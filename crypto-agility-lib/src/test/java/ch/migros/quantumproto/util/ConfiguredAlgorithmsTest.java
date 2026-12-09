package ch.migros.quantumproto.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.OutputStream;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.Security;
import java.util.Date;

import org.bouncycastle.asn1.ASN1Encodable;
import org.bouncycastle.asn1.ASN1ObjectIdentifier;
import org.bouncycastle.asn1.nist.NISTObjectIdentifiers;
import org.bouncycastle.asn1.pkcs.Attribute;
import org.bouncycastle.asn1.pkcs.PKCSObjectIdentifiers;
import org.bouncycastle.asn1.x500.X500Name;
import org.bouncycastle.asn1.x509.AltSignatureAlgorithm;
import org.bouncycastle.asn1.x509.Extensions;
import org.bouncycastle.cert.X509CertificateHolder;
import org.bouncycastle.cert.X509v3CertificateBuilder;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.bouncycastle.operator.ContentSigner;
import org.bouncycastle.operator.ContentVerifier;
import org.bouncycastle.pkcs.PKCS10CertificationRequest;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import ch.migros.quantumproto.hybrid.HybridCertificateBuilder;

/**
 * Runs the algorithm names used in the services' crypto_config.ini files
 * through the same CA, CSR and JWT signing paths the services use.
 */
class ConfiguredAlgorithmsTest {

    @BeforeAll
    static void addProvider() {
        Security.addProvider(new BouncyCastleProvider());
    }

    private static X509CertificateHolder issue(String caSigAlg, KeyPair caKeys, X509CertificateHolder root,
            String subjectSigAlg, KeyPair subjectKeys) throws Exception {
        PKCS10CertificationRequest csr = CertificateUtils.createCertificationRequest(subjectSigAlg, subjectKeys,
                new X500Name("CN=subject"), null);
        Date now = new Date();
        X509v3CertificateBuilder builder = new X509v3CertificateBuilder(root.getSubject(), BigInteger.TWO,
                new Date(now.getTime() - 3600_000L), new Date(now.getTime() + 3600_000L), csr.getSubject(),
                csr.getSubjectPublicKeyInfo());
        for (Attribute attr : csr.getAttributes(PKCSObjectIdentifiers.pkcs_9_at_extensionRequest)) {
            for (ASN1Encodable value : attr.getAttributeValues()) {
                Extensions ext = Extensions.getInstance(value);
                for (ASN1ObjectIdentifier oid : ext.getExtensionOIDs())
                    builder.addExtension(ext.getExtension(oid));
            }
        }
        return CertificateUtils.signCert(builder, caSigAlg, caKeys);
    }

    private static X509CertificateHolder selfSigned(String sigAlg, KeyPair keys) throws Exception {
        X500Name name = new X500Name("CN=cert-auth");
        Date now = new Date();
        X509v3CertificateBuilder builder = HybridCertificateBuilder.createBuilder(name, BigInteger.ONE,
                new Date(now.getTime() - 3600_000L), new Date(now.getTime() + 3600_000L), name, keys.getPublic());
        return CertificateUtils.signCert(builder, sigAlg, keys);
    }

    @ParameterizedTest
    @CsvSource({ "SHA256WITHRSA>>>DILITHIUM5", "SHA256WITHRSA>>>FALCON-1024" })
    void nestedTlsChainVerifies(String sigAlg) throws Exception {
        KeyPair caKeys = KeyGenUtils.generateKeyPair(sigAlg);
        X509CertificateHolder root = selfSigned(sigAlg, caKeys);
        assertTrue(CertificateUtils.checkCert(root, root));

        KeyPair leafKeys = KeyGenUtils.generateKeyPair(sigAlg);
        X509CertificateHolder leaf = issue(sigAlg, caKeys, root, sigAlg, leafKeys);
        assertTrue(CertificateUtils.isHybridCert(leaf));
        assertTrue(CertificateUtils.checkCert(leaf, root));
    }

    @ParameterizedTest
    @CsvSource({ "RS256||DILI5" })
    void compositeJwtSignsAndVerifiesWithNestedAppCa(String jsonId) throws Exception {
        String caSigAlg = "SHA256WITHRSA>>>DILITHIUM5";
        KeyPair caKeys = KeyGenUtils.generateKeyPair(caSigAlg);
        X509CertificateHolder root = selfSigned(caSigAlg, caKeys);

        AltSignatureAlgorithm alt = AltSignatureAlgorithm
                .fromExtensions(root.getExtensions());
        assertEquals(NISTObjectIdentifiers.id_ml_dsa_87, alt.getAlgorithm().getAlgorithm(),
                "DILITHIUM5 resolves to ML-DSA-87 in Bouncy Castle 1.79+");

        String sigAlg = JWTUtils.algToSigAlgName(jsonId);
        KeyPair appKeys = KeyGenUtils.generateKeyPair(sigAlg);
        X509CertificateHolder appCert = issue(caSigAlg, caKeys, root, sigAlg, appKeys);
        assertTrue(CertificateUtils.checkCert(appCert, root));

        byte[] tbs = "header.payload".getBytes(StandardCharsets.UTF_8);
        ContentSigner signer = SignatureUtils.getContentSignerBuilder(sigAlg).build(appKeys.getPrivate());
        try (OutputStream os = signer.getOutputStream()) {
            os.write(tbs);
        }
        byte[] signature = signer.getSignature();

        ContentVerifier verifier = SignatureUtils.getContentVerifier(appCert, sigAlg);
        try (OutputStream os = verifier.getOutputStream()) {
            os.write(tbs);
        }
        assertTrue(verifier.verify(signature));

        ContentVerifier tampered = SignatureUtils.getContentVerifier(appCert, sigAlg);
        try (OutputStream os = tampered.getOutputStream()) {
            os.write("header.other".getBytes(StandardCharsets.UTF_8));
        }
        assertTrue(!tampered.verify(signature));
    }
}
