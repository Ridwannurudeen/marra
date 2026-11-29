package xyz.marra.device

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.io.FileNotFoundException
import java.nio.file.Files
import java.nio.file.LinkOption
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

interface DeviceStateStore {
    fun write(name: String, value: String)
    fun read(name: String): String?
    fun reset()
}

class EncryptedStateStore(context: Context) : DeviceStateStore {
    private val directory = File(context.noBackupFilesDir, "device-state")
    private val audioDirectory = File(context.noBackupFilesDir, "public-audio")
    private val alias = "marra-device-state-a"

    private fun file(name: String): AtomicFile {
        require(name in setOf("balance", "library", "pairings", "preferences"))
        return AtomicFile(File(directory, name))
    }

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
            generateKey()
        }
    }

    @Synchronized
    override fun write(name: String, value: String) {
        val bytes = value.toByteArray(Charsets.UTF_8)
        require(bytes.size <= 2 * 1024 * 1024)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        cipher.updateAAD(name.toByteArray(Charsets.UTF_8))
        val encrypted = cipher.doFinal(bytes)
        val target = file(name)
        check(directory.isDirectory || directory.mkdirs()) { "Could not create device state directory" }
        val stream = target.startWrite()
        try {
            stream.write(byteArrayOf(1, cipher.iv.size.toByte()))
            stream.write(cipher.iv)
            stream.write(encrypted)
            target.finishWrite(stream)
        } catch (error: Exception) {
            target.failWrite(stream)
            throw error
        }
    }

    @Synchronized
    override fun read(name: String): String? {
        val target = file(name)
        val input = try { target.openRead() } catch (error: FileNotFoundException) {
            if (target.baseFile.exists()) throw error
            return null
        }
        val bytes = input.use {
            require(it.channel.size() in 30..(2 * 1024 * 1024 + 64))
            it.readBytes()
        }
        require(bytes.size in 30..(2 * 1024 * 1024 + 64) && bytes[0] == 1.toByte() && bytes[1] == 12.toByte())
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes.copyOfRange(2, 14)))
        cipher.updateAAD(name.toByteArray(Charsets.UTF_8))
        return cipher.doFinal(bytes.copyOfRange(14, bytes.size)).toString(Charsets.UTF_8)
    }

    @Synchronized
    override fun reset() {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        store.deleteEntry(alias)
        check(!store.containsAlias(alias)) { "Could not erase the device-state key" }
        for (owned in listOf(directory, audioDirectory)) {
            val path = owned.toPath()
            if (!Files.notExists(path, LinkOption.NOFOLLOW_LINKS)) {
                Files.walk(path).use { entries ->
                    entries.sorted(Comparator.reverseOrder()).forEach(Files::delete)
                }
            }
        }
    }

}
