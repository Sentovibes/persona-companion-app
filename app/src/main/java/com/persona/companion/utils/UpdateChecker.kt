package com.persona.companion.utils

import androidx.compose.ui.unit.sp

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import com.persona.companion.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URL

data class UpdateInfo(
    val latestVersion: String,
    val downloadUrl: String,
    val releaseNotes: String,
    val isUpdateAvailable: Boolean
)

object UpdateChecker {
    private const val GITHUB_API_URL = "https://api.github.com/repos/Sentovibes/persona-companion-app/releases/latest"
    private const val PLAY_STORE = "com.android.vending"
    private val CURRENT_VERSION = BuildConfig.VERSION_NAME

    /** Google Play must be the only source of updates for the copies it installs. */
    fun isPlayInstall(context: Context): Boolean = try {
        val pm = context.packageManager
        val installer = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            pm.getInstallSourceInfo(context.packageName).installingPackageName
        } else {
            @Suppress("DEPRECATION")
            pm.getInstallerPackageName(context.packageName)
        }
        installer == PLAY_STORE
    } catch (_: Exception) {
        false
    }

    fun openPlayListing(context: Context) {
        val id = context.packageName
        try {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$id")).setPackage(PLAY_STORE))
        } catch (_: ActivityNotFoundException) {
            openLink(context, "https://play.google.com/store/apps/details?id=$id")
        }
    }

    fun openLink(context: Context, url: String) {
        try {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: ActivityNotFoundException) {
        }
    }

    suspend fun checkForUpdates(): Result<UpdateInfo> = withContext(Dispatchers.IO) {
        try {
            val connection = URL(GITHUB_API_URL).openConnection() as java.net.HttpURLConnection
            connection.setRequestProperty("Accept", "application/vnd.github.v3+json")
            connection.connectTimeout = 10000
            connection.readTimeout = 10000
            
            if (connection.responseCode == 403) {
                return@withContext Result.failure(java.io.IOException("Rate limit exceeded"))
            }
            
            val response = connection.getInputStream().bufferedReader().use { it.readText() }
            val json = JSONObject(response)
            
            val rawTag = json.getString("tag_name")
            val latestVersion = rawTag.trim().replace(Regex("^[^0-9]+"), "")
            val releaseNotes = json.optString("body", "No release notes available")
            val assets = json.getJSONArray("assets")
            
            var downloadUrl = ""
            for (i in 0 until assets.length()) {
                val asset = assets.getJSONObject(i)
                val name = asset.getString("name")
                if (name.endsWith(".apk")) {
                    downloadUrl = asset.getString("browser_download_url")
                    break
                }
            }
            
            // A release without an APK has nothing to download
            val isUpdateAvailable = downloadUrl.isNotEmpty() && compareVersions(latestVersion, CURRENT_VERSION) > 0
            
            Result.success(
                UpdateInfo(
                    latestVersion = latestVersion,
                    downloadUrl = downloadUrl,
                    releaseNotes = releaseNotes,
                    isUpdateAvailable = isUpdateAvailable
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
    
    private fun sanitizeVersion(version: String): List<Int> {
        val clean = version.trim().substringBefore("-").replace(Regex("^[^0-9]+"), "")
        return clean.split(".").mapNotNull { it.toIntOrNull() }
    }

    private fun compareVersions(v1: String, v2: String): Int {
        val parts1 = sanitizeVersion(v1)
        val parts2 = sanitizeVersion(v2)
        
        for (i in 0 until maxOf(parts1.size, parts2.size)) {
            val p1 = parts1.getOrNull(i) ?: 0
            val p2 = parts2.getOrNull(i) ?: 0
            if (p1 != p2) return p1.compareTo(p2)
        }
        return 0
    }
}
