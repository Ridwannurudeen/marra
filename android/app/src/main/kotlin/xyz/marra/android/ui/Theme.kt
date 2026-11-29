package xyz.marra.android.ui

import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import xyz.marra.android.R

/** Working Counterfoil identity; owner approval remains open. */
object Counterfoil {
    val slip = Color(0xFFFFFFFF)
    val paper = Color(0xFFF1ECE0)
    val ink = Color(0xFF121A2F)
    val print = Color(0xFF5C5346)
    val rule = Color(0xFFB9AE9C)
    val edge = Color(0xFF7A6F60)
    val moneyIn = Color(0xFF0B6B3A)
    val moneyInSoft = Color(0xFFDDF0E3)
    val caution = Color(0xFFFFC533)
    val leaves = Color(0xFF2447C6)
    val leavesSoft = Color(0xFFE3E9FB)
    val space = 8.dp
    val gutter = 20.dp
    val control = RoundedCornerShape(6.dp)
    val disc = CircleShape
    val replay = 128.dp
    val band = 108.dp
    val font = FontFamily(Font(R.font.andika_regular), Font(R.font.andika_bold, FontWeight.Bold))
    val typography = Typography(
        displayLarge = TextStyle(fontFamily = font, fontWeight = FontWeight.Bold, fontSize = 112.sp, lineHeight = 116.sp),
        headlineLarge = TextStyle(fontFamily = font, fontWeight = FontWeight.Bold, fontSize = 28.sp, lineHeight = 36.sp),
        titleLarge = TextStyle(fontFamily = font, fontWeight = FontWeight.Bold, fontSize = 24.sp, lineHeight = 32.sp),
        titleMedium = TextStyle(fontFamily = font, fontWeight = FontWeight.Bold, fontSize = 22.sp, lineHeight = 28.sp),
        bodyLarge = TextStyle(fontFamily = font, fontWeight = FontWeight.Normal, fontSize = 18.sp, lineHeight = 27.sp),
        bodyMedium = TextStyle(fontFamily = font, fontWeight = FontWeight.Normal, fontSize = 16.sp, lineHeight = 24.sp),
        labelLarge = TextStyle(fontFamily = font, fontWeight = FontWeight.Bold, fontSize = 16.sp, lineHeight = 24.sp),
    )
}

@Composable
fun MarraTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = Counterfoil.ink, onPrimary = Counterfoil.slip,
            secondary = Counterfoil.leaves, onSecondary = Counterfoil.slip,
            background = Counterfoil.slip, onBackground = Counterfoil.ink,
            surface = Counterfoil.slip, onSurface = Counterfoil.ink,
            surfaceVariant = Counterfoil.paper, onSurfaceVariant = Counterfoil.print,
            outline = Counterfoil.edge, error = Counterfoil.ink, onError = Counterfoil.caution,
        ),
        typography = Counterfoil.typography,
        content = content,
    )
}
