import com.android.apksig.ApkSigner;
import java.io.File;
import java.util.List;
import sun.security.tools.keytool.CertAndKeyGen;
import sun.security.x509.X500Name;

// Signs a temporary synthetic APK. The key exists only in this test JVM.
class SignFixture {
    public static void main(String[] args) throws Exception {
        var key = new CertAndKeyGen("RSA", "SHA256withRSA");
        key.generate(2048);
        var cert = key.getSelfCertificate(new X500Name("CN=" + args[2]), 86400L);
        var signer = new ApkSigner.SignerConfig.Builder("fixture", key.getPrivateKey(), List.of(cert)).build();
        new ApkSigner.Builder(List.of(signer)).setInputApk(new File(args[0])).setOutputApk(new File(args[1]))
            .setMinSdkVersion(26).setV1SigningEnabled(false).setV2SigningEnabled(true).setV3SigningEnabled(true).build().sign();
    }
}
