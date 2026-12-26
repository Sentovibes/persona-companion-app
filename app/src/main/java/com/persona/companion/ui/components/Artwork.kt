package com.persona.companion.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.persona.companion.data.UserPreferences
import com.persona.companion.ui.theme.HairlineStrong
import com.persona.companion.ui.theme.Surface
import com.persona.companion.ui.theme.SurfaceRaised
import com.persona.companion.ui.theme.TextSecondary
import com.persona.companion.ui.theme.onColor
import com.persona.companion.ui.theme.readable
import com.persona.companion.utils.LinkPictures
import com.persona.companion.utils.enemyImage
import com.persona.companion.utils.personaImage

@Composable
private fun rememberArtwork(name: String, isEnemy: Boolean, gameId: String): ImageRequest {
    val context = LocalContext.current
    return remember(name, isEnemy, gameId) {
        ImageRequest.Builder(context)
            .apply { if (isEnemy) enemyImage(context, gameId, name) else personaImage(context, gameId, name) }
            .crossfade(true)
            .build()
    }
}

/** The round picture in a list row, with the level on its corner. Laid out like the website's. */
@Composable
fun LevelAvatar(name: String, isEnemy: Boolean, gameId: String, level: Int?, accentColor: Color, modifier: Modifier = Modifier) {
    var missing by remember(name, isEnemy, gameId) { mutableStateOf(false) }
    Box(modifier.size(48.dp)) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .clip(CircleShape)
                .background(if (missing) accentColor.copy(alpha = 0.13f) else Surface)
                .border(1.5.dp, HairlineStrong, CircleShape),
            contentAlignment = Alignment.Center
        ) {
            if (missing) {
                Icon(
                    imageVector = if (isEnemy) Icons.Default.Shield else Icons.Default.AccountCircle,
                    contentDescription = null,
                    tint = accentColor.readable(),
                    modifier = Modifier.size(22.dp)
                )
            } else {
                AsyncImage(
                    model = rememberArtwork(name, isEnemy, gameId),
                    contentDescription = null,
                    modifier = Modifier.fillMaxSize().padding(1.5.dp).clip(CircleShape),
                    contentScale = ContentScale.Crop,
                    onError = { missing = true }
                )
            }
        }
        Text(
            text = "${level ?: "?"}",
            color = accentColor.onColor(),
            fontSize = 10.5.sp,
            lineHeight = 13.sp,
            fontWeight = FontWeight.ExtraBold,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .offset(x = 4.dp, y = 4.dp)
                .background(accentColor, RoundedCornerShape(8.dp))
                .border(1.dp, Color.Black.copy(alpha = 0.3f), RoundedCornerShape(8.dp))
                .padding(horizontal = 5.dp, vertical = 1.dp)
                .spokenAs("Level ${level ?: "unknown"}")
        )
    }
}

/** The round picture of who a link is with. Decorative: the name is always next to it. */
@Composable
fun LinkAvatar(gameId: String, characterName: String?, modifier: Modifier = Modifier, size: Dp = 48.dp) {
    var missing by remember(gameId, characterName) { mutableStateOf(characterName.isNullOrBlank()) }
    val context = LocalContext.current
    val path = remember(gameId, characterName) {
        val femaleLead = gameId == "p3p" && UserPreferences(context).getP3PProtagonist() == UserPreferences.P3PProtagonist.FEMC
        LinkPictures.path(gameId, characterName.orEmpty(), femaleLead)
    }
    Box(
        modifier = modifier.size(size).clip(CircleShape).background(SurfaceRaised).border(1.5.dp, HairlineStrong, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        if (missing) {
            Icon(Icons.Default.AccountCircle, null, tint = TextSecondary, modifier = Modifier.size(size / 2))
        } else {
            AsyncImage(
                model = "file:///android_asset/$path",
                contentDescription = null,
                modifier = Modifier.fillMaxSize().padding(1.5.dp).clip(CircleShape),
                contentScale = ContentScale.Crop,
                onError = { missing = true }
            )
        }
    }
}

/** The whole picture, uncropped, as large as [modifier] allows. A tap shows it larger. Leaves no gap when there is no picture. */
@Composable
fun Artwork(name: String, isEnemy: Boolean, gameId: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    var missing by remember(name, isEnemy, gameId) { mutableStateOf(false) }
    if (missing) return
    AsyncImage(
        model = rememberArtwork(name, isEnemy, gameId),
        contentDescription = "Image of $name",
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClickLabel = "Show full image", role = Role.Button, onClick = onClick),
        contentScale = ContentScale.Fit,
        onError = { missing = true }
    )
}
