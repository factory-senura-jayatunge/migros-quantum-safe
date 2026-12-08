package ch.migros.quantumproto.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.Security;

import org.bouncycastle.asn1.ASN1ObjectIdentifier;
import org.bouncycastle.asn1.nist.NISTObjectIdentifiers;
import org.bouncycastle.asn1.x509.AltSignatureAlgorithm;
import org.bouncycastle.asn1.x509.SubjectPublicKeyInfo;
import org.bouncycastle.cert.X509CertificateHolder;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.bouncycastle.operator.ContentSigner;
import org.bouncycastle.operator.ContentVerifier;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class MLDSARoundTripTest {

    @BeforeAll
    static void addProvider() {
        Security.addProvider(new BouncyCastleProvider());
    }

    private static boolean signAndVerify(X509CertificateHolder cert, KeyPair keys, String sigAlg, String signed,
            String verified) throws Exception {
        ContentSigner signer = SignatureUtils.getContentSignerBuilder(sigAlg).build(keys.getPrivate());
        try (OutputStream os = signer.getOutputStream()) {
            os.write(signed.getBytes(StandardCharsets.UTF_8));
        }
        byte[] signature = signer.getSignature();
        ContentVerifier verifier = SignatureUtils.getContentVerifier(cert, sigAlg);
        try (OutputStream os = verifier.getOutputStream()) {
            os.write(verified.getBytes(StandardCharsets.UTF_8));
        }
        return verifier.verify(signature);
    }

    @ParameterizedTest
    @CsvSource({ "ML-DSA-44, 2.16.840.1.101.3.4.3.17", "ML-DSA-65, 2.16.840.1.101.3.4.3.18",
            "ML-DSA-87, 2.16.840.1.101.3.4.3.19" })
    void atomicMLDSASignsAndVerifies(String sigAlg, String oid) throws Exception {
        KeyPair keys = KeyGenUtils.generateKeyPair(sigAlg);
        X509CertificateHolder cert = ConfiguredAlgorithmsTest.selfSigned(sigAlg, keys);
        assertEquals(new ASN1ObjectIdentifier(oid), cert.getSubjectPublicKeyInfo().getAlgorithm().getAlgorithm());
        assertEquals(new ASN1ObjectIdentifier(oid), cert.getSignatureAlgorithm().getAlgorithm());
        assertTrue(CertificateUtils.checkCert(cert, cert));
        assertTrue(signAndVerify(cert, keys, sigAlg, "header.payload", "header.payload"));
        assertFalse(signAndVerify(cert, keys, sigAlg, "header.payload", "header.other"));
    }

    @Test
    void compositeRsaMLDSA65SignsAndVerifies() throws Exception {
        String caSigAlg = "SHA256WITHRSA>>>ML-DSA-65";
        KeyPair caKeys = KeyGenUtils.generateKeyPair(caSigAlg);
        X509CertificateHolder root = ConfiguredAlgorithmsTest.selfSigned(caSigAlg, caKeys);

        String sigAlg = "SHA256WITHRSA||ML-DSA-65";
        KeyPair keys = KeyGenUtils.generateKeyPair(sigAlg);
        X509CertificateHolder cert = ConfiguredAlgorithmsTest.issue(caSigAlg, caKeys, root, sigAlg, keys);
        assertTrue(CertificateUtils.checkCert(cert, root));
        assertTrue(signAndVerify(cert, keys, sigAlg, "header.payload", "header.payload"));
        assertFalse(signAndVerify(cert, keys, sigAlg, "header.payload", "header.other"));
    }

    @Test
    void nestedRsaMLDSA65ChainVerifiesAndMLDSAKeyIsSelectable() throws Exception {
        String sigAlg = "SHA256WITHRSA>>>ML-DSA-65";
        KeyPair caKeys = KeyGenUtils.generateKeyPair(sigAlg);
        X509CertificateHolder root = ConfiguredAlgorithmsTest.selfSigned(sigAlg, caKeys);
        assertEquals(NISTObjectIdentifiers.id_ml_dsa_65,
                AltSignatureAlgorithm.fromExtensions(root.getExtensions()).getAlgorithm().getAlgorithm());

        KeyPair leafKeys = KeyGenUtils.generateKeyPair(sigAlg);
        X509CertificateHolder leaf = ConfiguredAlgorithmsTest.issue(sigAlg, caKeys, root, sigAlg, leafKeys);
        assertTrue(CertificateUtils.isHybridCert(leaf));
        assertTrue(CertificateUtils.checkCert(leaf, root));

        SubjectPublicKeyInfo pq = CertificateUtils.extractPublicKeyForUseWith(leaf, "ML-DSA-65");
        assertEquals(NISTObjectIdentifiers.id_ml_dsa_65, pq.getAlgorithm().getAlgorithm());
    }

    @ParameterizedTest
    @CsvSource({ "ML-DSA-44, ML-DSA-44", "ML-DSA-65, ML-DSA-65", "ML-DSA-87, ML-DSA-87",
            "RS256||ML-DSA-65, SHA256WITHRSA||ML-DSA-65", "RS256, SHA256WITHRSA", "ES256, SHA256withECDSA",
            "DILI5, DILITHIUM5", "FAL10, FALCON-1024", "RS256||DILI5, SHA256WITHRSA||DILITHIUM5" })
    void joseAlgNamesMap(String alg, String sigAlg) {
        assertEquals(sigAlg, JWTUtils.algToSigAlgName(alg));
    }
}
