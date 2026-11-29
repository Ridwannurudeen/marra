package xyz.marra.android.ui

import android.content.res.Configuration
import android.content.res.Resources
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.math.BigDecimal
import java.text.NumberFormat
import java.util.Currency
import java.util.Locale
import marra.MONEY_PROFILES
import marra.FEE_MODE_UNCONFIRMED
import marra.str
import kotlinx.serialization.json.jsonObject
import xyz.marra.android.R
import xyz.marra.device.ReaderResult
import xyz.marra.device.lockSlip

fun displayMoney(minor: String, currency: String, language: String): String {
    require(Regex("-?(0|[1-9][0-9]*)").matches(minor) && minor != "-0")
    val profile = requireNotNull(MONEY_PROFILES.values.firstOrNull { it.currency == currency })
    val region = mapOf("en" to "en-NG", "ha" to "ha-NG", "sw" to "sw-KE", "hi" to "hi-IN", "fr" to "fr-FR").getValue(language)
    return NumberFormat.getCurrencyInstance(Locale.forLanguageTag(region)).apply {
        this.currency = Currency.getInstance(currency)
        minimumFractionDigits = 0
        maximumFractionDigits = profile.minorDigits
    }.format(BigDecimal(minor).movePointLeft(profile.minorDigits))
}

@Composable
internal fun readerResources(language: String): Resources {
    val context = LocalContext.current
    val configuration = LocalConfiguration.current
    return remember(context, configuration, language) {
        context.createConfigurationContext(Configuration(configuration).apply {
            setLocale(Locale.forLanguageTag(language))
        }).resources
    }
}

internal enum class ReaderSymbol { SPEAKER, SOUND_OFF, LOCK, CAUTION, INCOMING, OUTGOING, ENVELOPE }

internal fun readerSymbol(result: ReaderResult?, voiceReady: Boolean): ReaderSymbol = when {
    result?.status == "secret" -> ReaderSymbol.LOCK
    !voiceReady -> ReaderSymbol.SOUND_OFF
    result == null -> ReaderSymbol.SPEAKER
    result.warnings.isNotEmpty() -> ReaderSymbol.CAUTION
    result.kind == "credit" -> ReaderSymbol.INCOMING
    result.kind == "unknown" -> ReaderSymbol.SPEAKER
    result.kind in setOf("failed", "reversal", "loan_due", "token") -> ReaderSymbol.ENVELOPE
    else -> ReaderSymbol.OUTGOING
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ReaderScreen(
    result: ReaderResult?, language: String, locked: Boolean, practice: Boolean, voiceReady: Boolean,
    onReplay: () -> Unit, onHelper: () -> Unit, onProof: () -> Unit,
) {
    val strings = readerResources(language)
    val slip = result?.let(::lockSlip)
    val symbol = readerSymbol(result, voiceReady)
    val secret = symbol == ReaderSymbol.LOCK
    val doubt = result?.warnings?.isNotEmpty() == true || !voiceReady
    val incoming = symbol == ReaderSymbol.INCOMING
    val band = when { secret -> Counterfoil.ink; doubt -> Counterfoil.caution; incoming -> Counterfoil.moneyIn; else -> Counterfoil.paper }
    val foreground = if (secret || incoming) Counterfoil.slip else Counterfoil.ink
    val title = when {
        secret -> R.string.reader_secret
        result?.status == "suspended" -> R.string.reader_suspended
        !voiceReady -> R.string.reader_no_voice
        result == null -> R.string.reader_ready
        "balance-mismatch" in result.warnings || "overlapping-frames" in result.warnings || "sender-conflict" in result.warnings -> R.string.reader_check
        "unknown-sender" in result.warnings -> R.string.reader_sender_unchecked
        result.kind == "credit" -> R.string.reader_credit
        result.kind == "debit" -> R.string.reader_debit
        result.kind == "fee" -> R.string.reader_fee
        result.kind == "failed" -> R.string.reader_failed
        result.kind == "reversal" -> R.string.reader_reversal
        else -> R.string.reader_private
    }
    Column(Modifier.fillMaxSize().background(Counterfoil.slip).safeDrawingPadding()) {
        BoxWithConstraints(Modifier.weight(1f).fillMaxWidth()) {
            Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).heightIn(min = maxHeight)) {
                FlowRow(Modifier.fillMaxWidth().heightIn(min = 48.dp).padding(horizontal = Counterfoil.space),
                    itemVerticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(strings.getString(R.string.reader_brand), style = MaterialTheme.typography.labelLarge)
                    TextButton(onClick = onHelper, enabled = !locked, modifier = Modifier.sizeIn(minWidth = 48.dp, minHeight = 48.dp)) {
                        Text(strings.getString(R.string.reader_setup))
                    }
                    if (practice) Text(strings.getString(R.string.reader_practice), style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.border(1.dp, Counterfoil.edge).padding(horizontal = 8.dp, vertical = 4.dp))
                    TextButton(onClick = onProof, enabled = !locked, modifier = Modifier.sizeIn(minWidth = 48.dp, minHeight = 48.dp)) {
                        Text(strings.getString(R.string.reader_proof))
                    }
                }
                Row(Modifier.fillMaxWidth().heightIn(min = Counterfoil.band).background(band).padding(Counterfoil.gutter),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    if (symbol == ReaderSymbol.SPEAKER) SpeakerSymbol(Modifier.size(64.dp), foreground)
                    else SlipSymbol(symbol, foreground, Modifier.size(64.dp))
                    Text(strings.getString(title), style = MaterialTheme.typography.titleMedium, color = foreground)
                }
                if (doubt && !secret) Canvas(Modifier.fillMaxWidth().height(8.dp)) {
                    drawRect(Counterfoil.caution)
                    var x = -16f
                    while (x < size.width) {
                        drawLine(Counterfoil.ink, Offset(x, size.height), Offset(x + 12f, 0f), 8f)
                        x += 24f
                    }
                }
                Spacer(Modifier.weight(1f))
                Column(Modifier.fillMaxWidth().padding(Counterfoil.gutter)) {
                    slip?.sender?.let { Text(it, style = MaterialTheme.typography.titleLarge) }
                    if (secret) {
                        Row(Modifier.padding(vertical = 24.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            repeat(6) { Box(Modifier.size(16.dp).background(Counterfoil.ink, Counterfoil.disc)) }
                        }
                    } else if (slip?.amount != null && slip.currency != null) {
                        BoxWithConstraints(Modifier.fillMaxWidth().padding(vertical = 12.dp)) {
                            val value = displayMoney(slip.amount, slip.currency, language)
                            val size = with(LocalDensity.current) { (maxWidth / (value.length.coerceAtLeast(5) * 0.67f)).toSp().value }
                                .coerceIn(28f, if (doubt) 56f else 112f)
                            Text(value, style = MaterialTheme.typography.displayLarge.copy(fontSize = size.sp, lineHeight = (size * 1.18f).sp,
                                textDirection = TextDirection.Ltr),
                                modifier = if (doubt) Modifier.border(2.dp, Counterfoil.edge, Counterfoil.control).padding(8.dp) else Modifier)
                        }
                        slip.party?.let { Text(it, style = MaterialTheme.typography.titleLarge) }
                    } else if (result == null) {
                        Text(strings.getString(R.string.reader_empty), style = MaterialTheme.typography.bodyLarge)
                    }
                    if (result != null && "unknown-sender" in result.warnings)
                        Text(strings.getString(R.string.reader_unknown_warning), style = MaterialTheme.typography.bodyLarge, modifier = Modifier.padding(top = 16.dp))
                    result?.replayEvents?.map { it.jsonObject }?.firstOrNull { it.str("phrase") == "fee-mode-unconfirmed" }?.let { fee ->
                        val disclosure = FEE_MODE_UNCONFIRMED.getValue(language)
                        Column(Modifier.padding(top = 16.dp)) {
                            Text(disclosure.charged, style = MaterialTheme.typography.bodyLarge)
                            Text(displayMoney(fee.str("value"), requireNotNull(result?.fields?.str("currency")), language),
                                style = MaterialTheme.typography.titleLarge.copy(textDirection = TextDirection.Ltr))
                            Text(disclosure.treatment, style = MaterialTheme.typography.bodyLarge)
                        }
                    }
                    if (result != null && "balance-mismatch" in result.warnings)
                        Text(strings.getString(R.string.reader_balance_warning), style = MaterialTheme.typography.bodyLarge, modifier = Modifier.padding(top = 16.dp))
                    if (result != null && "overlapping-frames" in result.warnings)
                        Text(strings.getString(R.string.reader_overlap_warning), style = MaterialTheme.typography.bodyLarge, modifier = Modifier.padding(top = 16.dp))
                    if (result != null && "sender-conflict" in result.warnings)
                        Text(strings.getString(R.string.reader_conflict_warning), style = MaterialTheme.typography.bodyLarge, modifier = Modifier.padding(top = 16.dp))
                }
                Spacer(Modifier.weight(1f))
            }
        }
        Box(Modifier.fillMaxWidth().padding(bottom = 16.dp), contentAlignment = Alignment.Center) {
            Button(onClick = onReplay, shape = Counterfoil.disc,
                contentPadding = PaddingValues(0.dp), modifier = Modifier.size(Counterfoil.replay)
                    .semantics { contentDescription = strings.getString(R.string.reader_replay) }) {
                SpeakerSymbol(Modifier.size(60.dp), Counterfoil.slip)
            }
        }
    }
}

@Composable
private fun SpeakerSymbol(modifier: Modifier, color: Color) = Canvas(modifier) {
    val sx = size.width / 48f
    val sy = size.height / 48f
    val speaker = Path().apply { moveTo(6*sx, 18*sy); lineTo(14*sx,18*sy); lineTo(25*sx,9*sy); lineTo(25*sx,39*sy); lineTo(14*sx,30*sy); lineTo(6*sx,30*sy); close() }
    drawPath(speaker, color)
    drawArc(color, -55f, 110f, false, Offset(21*sx,13*sy), Size(18*sx,22*sy), style = Stroke(3*sx, cap = StrokeCap.Round))
    drawArc(color, -55f, 110f, false, Offset(22*sx,7*sy), Size(24*sx,34*sy), style = Stroke(3*sx, cap = StrokeCap.Round))
}

@Composable
private fun SlipSymbol(symbol: ReaderSymbol, color: Color, modifier: Modifier) = Canvas(modifier) {
    val u = size.width / 48f
    if (symbol == ReaderSymbol.SOUND_OFF) {
        val speaker = Path().apply { moveTo(4*u,18*u); lineTo(12*u,18*u); lineTo(23*u,9*u); lineTo(23*u,39*u); lineTo(12*u,30*u); lineTo(4*u,30*u); close() }
        drawPath(speaker, color)
        drawLine(color, Offset(30*u,18*u), Offset(42*u,30*u), 4*u, StrokeCap.Round)
        drawLine(color, Offset(42*u,18*u), Offset(30*u,30*u), 4*u, StrokeCap.Round)
    } else if (symbol == ReaderSymbol.ENVELOPE) {
        drawRect(color, Offset(5*u,11*u), Size(38*u,26*u), style = Stroke(3*u))
        val flap = Path().apply { moveTo(5*u,11*u); lineTo(24*u,26*u); lineTo(43*u,11*u) }
        drawPath(flap, color, style = Stroke(3*u, cap = StrokeCap.Round))
    } else if (symbol == ReaderSymbol.LOCK) {
        drawRoundRect(color, Offset(9*u,21*u), Size(30*u,23*u), androidx.compose.ui.geometry.CornerRadius(3*u))
        drawArc(color, 180f, 180f, false, Offset(15*u,5*u), Size(18*u,30*u), style = Stroke(4.5f*u))
    } else if (symbol == ReaderSymbol.CAUTION) {
        val path = Path().apply { moveTo(24*u,4*u); lineTo(46*u,44*u); lineTo(2*u,44*u); close() }
        drawPath(path, color, style = Stroke(3*u, cap = StrokeCap.Round))
        drawLine(color, Offset(24*u,17*u), Offset(24*u,29*u), 4*u, StrokeCap.Round)
        drawCircle(color, 2.2f*u, Offset(24*u,36*u))
    } else {
        val incoming = symbol == ReaderSymbol.INCOMING
        drawCircle(color, 10*u, Offset(13*u,34*u), style = Stroke(3*u))
        val from = if (incoming) Offset(40*u,7*u) else Offset(22*u,26*u)
        val to = if (incoming) Offset(22*u,26*u) else Offset(40*u,7*u)
        drawLine(color, from, to, 4.5f*u, StrokeCap.Round)
        val path = Path().apply {
            if (incoming) { moveTo(22*u,13*u); lineTo(22*u,26*u); lineTo(35*u,26*u) }
            else { moveTo(27*u,7*u); lineTo(40*u,7*u); lineTo(40*u,20*u) }
        }
        drawPath(path, color, style = Stroke(4.5f*u, cap = StrokeCap.Round))
    }
}
