const fs = require('node:fs');
const path = require('node:path');
const {
  withAndroidManifest,
  withAndroidStyles,
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
  withMainApplication,
} = require('expo/config-plugins');

const MARKER = '// --- Lich Am Duong Android Release & Audio Config ---';
const PROGUARD_MARKER = '# --- Lich Am Duong R8 Rules ---';
const ONNX_DEP = 'implementation("com.microsoft.onnxruntime:onnxruntime-android:1.32.0")';
const TTS_PACKAGE_LINE = 'add(vn.lichamduong.app.tts.NamMinhTtsPackage())';
const MODEL_FILENAMES = [
  'nam-minh-daogia-v1-fp16.onnx',
  'thuc-doan-sach-hien-dai-fp16.onnx',
];
const BOOK_FILENAMES = ['Dao-Duc-Kinh-81-Chuong.epub', 'Nam-Hoa-Kinh-22-Thien.epub'];

function resolveBundledBookPath(projectRoot, fileName) {
  const candidates = [
    path.resolve(projectRoot, 'build', 'books', fileName),
    `D:/công việc/Lich van nien/build/books/${fileName}`,
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).size > 100_000) {
      return candidate;
    }
  }
  throw new Error(`Missing bundled EPUB (${fileName}). Run npm run books:build first.`);
}

function resolveOnnxModelPath(projectRoot, fileName) {
  const candidates = [
    path.resolve(projectRoot, 'build', 'tts', fileName),
    `D:/công việc/Lich van nien/build/tts/${fileName}`,
    `D:/APK/LichAmDuong/tts-train/out/${fileName}`,
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).size > 10_000_000) {
      return candidate;
    }
  }
  throw new Error(`Missing trained ONNX model (${fileName}). Checked: ${candidates.join(', ')}`);
}

const NAM_MINH_TTS_MODULE_KT = `package vn.lichamduong.app.tts

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileOutputStream
import java.nio.FloatBuffer
import java.nio.LongBuffer
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.abs

object NamMinhTtsBridge {
  @Volatile var activeModule: NamMinhTtsModule? = null

  fun dispatchAction(action: String) {
    activeModule?.handleNativeAction(action)
  }
}

class NamMinhTtsService : Service() {
  companion object {
    const val CHANNEL_ID = "nam_minh_tts_playback"
    const val NOTIFICATION_ID = 7102
    const val ACTION_START_OR_UPDATE = "vn.lichamduong.app.tts.ACTION_START_OR_UPDATE"
    const val ACTION_PAUSE = "vn.lichamduong.app.tts.ACTION_PAUSE"
    const val ACTION_RESUME = "vn.lichamduong.app.tts.ACTION_RESUME"
    const val ACTION_STOP = "vn.lichamduong.app.tts.ACTION_STOP"
    const val EXTRA_TITLE = "title"
    const val EXTRA_SUBTITLE = "subtitle"
    const val EXTRA_IS_PLAYING = "isPlaying"
  }

  private var wakeLock: PowerManager.WakeLock? = null

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (nm.getNotificationChannel(CHANNEL_ID) == null) {
        val ch = NotificationChannel(
          CHANNEL_ID,
          "Giọng đọc Đạo Gia",
          NotificationManager.IMPORTANCE_LOW
        ).apply {
          description = "Điều khiển khi nghe Đạo Đức Kinh và Nam Hoa Kinh"
          setShowBadge(false)
        }
        nm.createNotificationChannel(ch)
      }
    }
  }

  private fun serviceIntent(action: String): PendingIntent {
    val intent = Intent(this, NamMinhTtsService::class.java).setAction(action)
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      PendingIntent.getForegroundService(this, action.hashCode(), intent, flags)
    } else {
      PendingIntent.getService(this, action.hashCode(), intent, flags)
    }
  }

  private fun updateWakeLock(hold: Boolean) {
    runCatching {
      if (hold) {
        if (wakeLock == null) {
          val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
          wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LichAmDuong:NamMinhTts").apply {
            setReferenceCounted(false)
          }
        }
        if (wakeLock?.isHeld == false) {
          wakeLock?.acquire(30L * 60L * 1000L)
        }
      } else {
        if (wakeLock?.isHeld == true) {
          wakeLock?.release()
        }
      }
    }
  }

  private fun buildNotification(title: String, subtitle: String, isPlaying: Boolean): Notification {
    ensureChannel()
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val contentPi = if (launchIntent != null) {
      PendingIntent.getActivity(
        this,
        7100,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    } else {
      null
    }

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }

    val smallIcon = if (applicationInfo.icon != 0) applicationInfo.icon else android.R.drawable.ic_media_play
    builder
      .setSmallIcon(smallIcon)
      .setContentTitle(title)
      .setContentText(subtitle)
      .setOngoing(isPlaying)
      .setOnlyAlertOnce(true)
    if (contentPi != null) builder.setContentIntent(contentPi)

    if (isPlaying) {
      builder.addAction(
        Notification.Action.Builder(
          android.R.drawable.ic_media_pause,
          "Tạm dừng",
          serviceIntent(ACTION_PAUSE)
        ).build()
      )
    } else {
      builder.addAction(
        Notification.Action.Builder(
          android.R.drawable.ic_media_play,
          "Tiếp tục",
          serviceIntent(ACTION_RESUME)
        ).build()
      )
    }
    builder.addAction(
      Notification.Action.Builder(
        android.R.drawable.ic_menu_close_clear_cancel,
        "Dừng",
        serviceIntent(ACTION_STOP)
      ).build()
    )
    return builder.build()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_PAUSE -> {
        updateWakeLock(false)
        NamMinhTtsBridge.dispatchAction("pause")
      }
      ACTION_RESUME -> {
        updateWakeLock(true)
        NamMinhTtsBridge.dispatchAction("resume")
      }
      ACTION_STOP -> {
        updateWakeLock(false)
        NamMinhTtsBridge.dispatchAction("stop")
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
      }
      else -> {
        val title = intent?.getStringExtra(EXTRA_TITLE) ?: "Lịch Âm Dương 2027 – Đạo Gia"
        val subtitle = intent?.getStringExtra(EXTRA_SUBTITLE) ?: "Giọng đọc Nam Minh"
        val isPlaying = intent?.getBooleanExtra(EXTRA_IS_PLAYING, true) ?: true
        val notif = buildNotification(title, subtitle, isPlaying)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
          startForeground(NOTIFICATION_ID, notif)
        }
        updateWakeLock(isPlaying)
      }
    }
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    updateWakeLock(false)
    super.onDestroy()
  }
}

class NamMinhTtsModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  companion object {
    private const val TAG = "NamMinhTts"
    private const val VOICE_NAM_MINH = "nam-minh"
    private const val VOICE_THUC_DOAN = "thuc-doan"
    private const val SAMPLE_RATE = 24000
    private val ALLOWED_BOOKS = setOf("Dao-Duc-Kinh-81-Chuong.epub", "Nam-Hoa-Kinh-22-Thien.epub")
    private data class VoiceSpec(val fileName: String, val stamp: String)
    private val VOICE_SPECS = mapOf(
      VOICE_NAM_MINH to VoiceSpec("nam-minh-daogia-v1-fp16.onnx", "nam-minh-daogia-v1-fp16-v1"),
      VOICE_THUC_DOAN to VoiceSpec("thuc-doan-sach-hien-dai-fp16.onnx", "thuc-doan-sach-hien-dai-fp16-v1")
    )
  }

  private val executor = Executors.newSingleThreadExecutor()
  private val sessionLock = Any()
  private val currentGen = AtomicLong(0L)
  private val pausedFlag = AtomicBoolean(false)

  @Volatile private var ortEnv: OrtEnvironment? = null
  private val sessions = HashMap<String, OrtSession>()
  @Volatile private var activeTrack: AudioTrack? = null
  @Volatile private var focusRequest: AudioFocusRequest? = null

  private val audioFocusListener = AudioManager.OnAudioFocusChangeListener { change ->
    if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
      pause()
      handleNativeAction("pause")
    }
  }

  init {
    NamMinhTtsBridge.activeModule = this
  }

  override fun getName(): String = "NamMinhTts"

  fun handleNativeAction(action: String) {
    when (action) {
      "pause" -> pause()
      "resume" -> resume()
      "stop" -> stop()
    }
    runCatching {
      reactApplicationContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("NamMinhTtsAction", action)
    }
  }

  private fun requestAudioFocus() {
    runCatching {
      val am = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val req = focusRequest ?: AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
          .setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_MEDIA)
              .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
              .build()
          )
          .setOnAudioFocusChangeListener(audioFocusListener)
          .build().also { focusRequest = it }
        am.requestAudioFocus(req)
      } else {
        @Suppress("DEPRECATION")
        am.requestAudioFocus(audioFocusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
      }
    }
  }

  private fun abandonAudioFocus() {
    runCatching {
      val am = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        focusRequest?.let { am.abandonAudioFocusRequest(it) }
      } else {
        @Suppress("DEPRECATION")
        am.abandonAudioFocus(audioFocusListener)
      }
    }
  }

  private fun resolveVoiceKey(voiceKey: String?): String =
    if (voiceKey == VOICE_THUC_DOAN) VOICE_THUC_DOAN else VOICE_NAM_MINH

  private fun ensureModelFile(voiceKey: String): File {
    val resolvedKey = resolveVoiceKey(voiceKey)
    val spec = VOICE_SPECS.getValue(resolvedKey)
    val ttsDir = File(reactApplicationContext.filesDir, "tts")
    if (!ttsDir.exists()) ttsDir.mkdirs()
    val modelFile = File(ttsDir, spec.fileName)
    val stampFile = File(ttsDir, "\${spec.fileName}.stamp")
    val stampOk = stampFile.exists() && runCatching { stampFile.readText() == spec.stamp }.getOrDefault(false)
    if (modelFile.exists() && modelFile.length() > 10_000_000L && stampOk) {
      return modelFile
    }
    val tmpFile = File(ttsDir, "\${spec.fileName}.tmp")
    reactApplicationContext.assets.open("tts/\${spec.fileName}").use { input ->
      FileOutputStream(tmpFile).use { output ->
        input.copyTo(output, 65536)
      }
    }
    if (modelFile.exists()) modelFile.delete()
    if (!tmpFile.renameTo(modelFile)) {
      tmpFile.copyTo(modelFile, overwrite = true)
      tmpFile.delete()
    }
    stampFile.writeText(spec.stamp)
    Log.i(TAG, "Unpacked ONNX asset (\$resolvedKey) -> \${modelFile.absolutePath} (\${modelFile.length()} bytes)")
    return modelFile
  }

  private fun getOrInitSession(voiceKey: String): OrtSession {
    val resolvedKey = resolveVoiceKey(voiceKey)
    synchronized(sessionLock) {
      val existing = sessions[resolvedKey]
      if (existing != null) return existing
      val t0 = SystemClock.elapsedRealtime()
      val modelFile = ensureModelFile(resolvedKey)
      val env = ortEnv ?: OrtEnvironment.getEnvironment().also { ortEnv = it }
      val opts = OrtSession.SessionOptions().apply {
        setIntraOpNumThreads(2)
        setInterOpNumThreads(1)
        setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
      }
      val sess = env.createSession(modelFile.absolutePath, opts)
      sessions[resolvedKey] = sess
      Log.i(TAG, "Loaded ONNX session (\$resolvedKey) in \${SystemClock.elapsedRealtime() - t0}ms")
      return sess
    }
  }

  private fun stopActiveTrack() {
    val tr = activeTrack
    activeTrack = null
    if (tr != null) {
      runCatching {
        if (tr.playState == AudioTrack.PLAYSTATE_PLAYING) tr.pause()
        tr.flush()
      }
    }
  }

  @ReactMethod
  fun warmup(voiceKey: String?, promise: Promise) {
    val resolvedKey = resolveVoiceKey(voiceKey)
    executor.execute {
      try {
        getOrInitSession(resolvedKey)
        promise.resolve(true)
      } catch (t: Throwable) {
        Log.e(TAG, "Warmup failed (\$resolvedKey)", t)
        promise.reject("TTS_WARMUP_ERROR", t.message, t)
      }
    }
  }

  @ReactMethod
  fun speak(
    voiceKey: String?,
    phonemeIds: ReadableArray,
    toneIds: ReadableArray,
    sylPos: ReadableArray,
    stressFlat: ReadableArray,
    speed: Double,
    pause: Double,
    promise: Promise
  ) {
    val resolvedKey = resolveVoiceKey(voiceKey)
    val myGen = currentGen.incrementAndGet()
    pausedFlag.set(false)
    stopActiveTrack()

    val n = phonemeIds.size()
    if (n <= 2) {
      promise.resolve("completed")
      return
    }
    val pArr = LongArray(n) { phonemeIds.getInt(it).toLong() }
    val tArr = LongArray(n) { toneIds.getInt(it).toLong() }
    val sArr = LongArray(n) { sylPos.getInt(it).toLong() }
    val stArr = FloatArray(n * 3) { idx ->
      if (idx < stressFlat.size()) stressFlat.getDouble(idx).toFloat() else if (idx % 3 == 0) 1f else 0f
    }

    executor.execute {
      if (myGen != currentGen.get()) {
        promise.resolve("stopped")
        return@execute
      }
      var tPhoneme: OnnxTensor? = null
      var tTone: OnnxTensor? = null
      var tSyl: OnnxTensor? = null
      var tVoice: OnnxTensor? = null
      var tSpeed: OnnxTensor? = null
      var tPitch: OnnxTensor? = null
      var tPause: OnnxTensor? = null
      var tStress: OnnxTensor? = null
      var results: OrtSession.Result? = null
      var track: AudioTrack? = null
      try {
        val sess = getOrInitSession(resolvedKey)
        val env = ortEnv!!
        if (myGen != currentGen.get()) {
          promise.resolve("stopped")
          return@execute
        }

        val tInf = SystemClock.elapsedRealtime()
        tPhoneme = OnnxTensor.createTensor(env, LongBuffer.wrap(pArr), longArrayOf(1L, n.toLong()))
        tTone = OnnxTensor.createTensor(env, LongBuffer.wrap(tArr), longArrayOf(1L, n.toLong()))
        tSyl = OnnxTensor.createTensor(env, LongBuffer.wrap(sArr), longArrayOf(1L, n.toLong()))
        val inputNames = sess.inputNames
        val inputs = HashMap<String, OnnxTensor>(8)
        inputs["phoneme_ids"] = tPhoneme
        inputs["tone_ids"] = tTone
        inputs["syl_pos"] = tSyl
        if (inputNames.contains("voice_id")) {
          tVoice = OnnxTensor.createTensor(env, LongBuffer.wrap(longArrayOf(0L)), longArrayOf(1L))
          inputs["voice_id"] = tVoice
        }
        if (inputNames.contains("speed")) {
          tSpeed = OnnxTensor.createTensor(env, FloatBuffer.wrap(floatArrayOf(speed.toFloat().coerceIn(0.6f, 1.5f))), longArrayOf(1L))
          inputs["speed"] = tSpeed
        }
        if (inputNames.contains("pitch_shift")) {
          tPitch = OnnxTensor.createTensor(env, FloatBuffer.wrap(floatArrayOf(0f)), longArrayOf(1L))
          inputs["pitch_shift"] = tPitch
        }
        if (inputNames.contains("pause")) {
          tPause = OnnxTensor.createTensor(env, FloatBuffer.wrap(floatArrayOf(pause.toFloat().coerceIn(0.6f, 1.8f))), longArrayOf(1L))
          inputs["pause"] = tPause
        }
        if (inputNames.contains("stress")) {
          tStress = OnnxTensor.createTensor(env, FloatBuffer.wrap(stArr), longArrayOf(1L, n.toLong(), 3L))
          inputs["stress"] = tStress
        }

        results = sess.run(inputs)
        val audioTensor = results[0] as? OnnxTensor
        val fb = audioTensor?.floatBuffer ?: throw IllegalStateException("Missing audio tensor")
        val raw = FloatArray(fb.remaining())
        fb.get(raw)
        val inferMs = SystemClock.elapsedRealtime() - tInf

        var peak = 0f
        for (sample in raw) {
          val a = abs(sample)
          if (a.isFinite() && a > peak) peak = a
        }
        val gain = if (peak > 0.96f) (0.96f / peak) else 1f
        val pcm = ShortArray(raw.size) { i ->
          val s = raw[i]
          val v = if (s.isFinite()) (s * gain).coerceIn(-1f, 1f) else 0f
          (v * 32767f).toInt().toShort()
        }
        val durMs = (pcm.size * 1000L) / SAMPLE_RATE
        Log.i(TAG, "Synthesized (\$resolvedKey) \${pcm.size} samples (\${durMs}ms) in \${inferMs}ms")

        if (myGen != currentGen.get() || pcm.isEmpty()) {
          promise.resolve(if (myGen != currentGen.get()) "stopped" else "completed")
          return@execute
        }

        val minBuf = AudioTrack.getMinBufferSize(
          SAMPLE_RATE,
          AudioFormat.CHANNEL_OUT_MONO,
          AudioFormat.ENCODING_PCM_16BIT
        )
        val bufSize = maxOf(minBuf, 8192)
        track = AudioTrack.Builder()
          .setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_MEDIA)
              .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
              .build()
          )
          .setAudioFormat(
            AudioFormat.Builder()
              .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
              .setSampleRate(SAMPLE_RATE)
              .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
              .build()
          )
          .setBufferSizeInBytes(bufSize)
          .setTransferMode(AudioTrack.MODE_STREAM)
          .build()

        activeTrack = track
        requestAudioFocus()
        track.play()

        var offset = 0
        val chunk = 2048
        var stopped = false
        while (offset < pcm.size) {
          if (myGen != currentGen.get()) {
            stopped = true
            break
          }
          while (pausedFlag.get()) {
            if (myGen != currentGen.get()) {
              stopped = true
              break
            }
            runCatching {
              if (track.playState == AudioTrack.PLAYSTATE_PLAYING) track.pause()
            }
            Thread.sleep(40L)
          }
          if (stopped) break
          if (track.playState != AudioTrack.PLAYSTATE_PLAYING) {
            runCatching { track.play() }
          }
          val count = minOf(chunk, pcm.size - offset)
          val written = track.write(pcm, offset, count, AudioTrack.WRITE_BLOCKING)
          if (written <= 0) {
            stopped = (myGen != currentGen.get())
            break
          }
          offset += written
        }

        if (!stopped && myGen == currentGen.get()) {
          val tailSilence = ShortArray(2880)
          track.write(tailSilence, 0, tailSilence.size, AudioTrack.WRITE_BLOCKING)
          runCatching { track.stop() }
          promise.resolve("completed")
        } else {
          runCatching {
            track.pause()
            track.flush()
            track.stop()
          }
          promise.resolve("stopped")
        }
      } catch (t: Throwable) {
        if (myGen != currentGen.get()) {
          promise.resolve("stopped")
        } else {
          Log.e(TAG, "ONNX speak error", t)
          promise.reject("TTS_SPEAK_ERROR", t.message, t)
        }
      } finally {
        if (activeTrack === track) activeTrack = null
        runCatching { track?.release() }
        runCatching { results?.close() }
        runCatching { tPhoneme?.close() }
        runCatching { tTone?.close() }
        runCatching { tSyl?.close() }
        runCatching { tVoice?.close() }
        runCatching { tSpeed?.close() }
        runCatching { tPitch?.close() }
        runCatching { tPause?.close() }
        runCatching { tStress?.close() }
      }
    }
  }

  @ReactMethod
  fun pause() {
    pausedFlag.set(true)
    runCatching {
      val tr = activeTrack
      if (tr != null && tr.playState == AudioTrack.PLAYSTATE_PLAYING) {
        tr.pause()
      }
    }
  }

  @ReactMethod
  fun resume() {
    pausedFlag.set(false)
    runCatching {
      val tr = activeTrack
      if (tr != null && tr.playState == AudioTrack.PLAYSTATE_PAUSED) {
        tr.play()
      }
    }
  }

  @ReactMethod
  fun stop() {
    currentGen.incrementAndGet()
    pausedFlag.set(false)
    stopActiveTrack()
    abandonAudioFocus()
  }

  @ReactMethod
  fun startForegroundPlayback(title: String, subtitle: String, isPlaying: Boolean) {
    runCatching {
      val ctx = reactApplicationContext
      val intent = Intent(ctx, NamMinhTtsService::class.java).apply {
        action = NamMinhTtsService.ACTION_START_OR_UPDATE
        putExtra(NamMinhTtsService.EXTRA_TITLE, title)
        putExtra(NamMinhTtsService.EXTRA_SUBTITLE, subtitle)
        putExtra(NamMinhTtsService.EXTRA_IS_PLAYING, isPlaying)
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        ctx.startForegroundService(intent)
      } else {
        ctx.startService(intent)
      }
    }
  }

  @ReactMethod
  fun stopForegroundPlayback() {
    runCatching {
      val ctx = reactApplicationContext
      ctx.stopService(Intent(ctx, NamMinhTtsService::class.java))
    }
  }

  @ReactMethod
  fun extractBundledBook(fileName: String, promise: Promise) {
    if (!ALLOWED_BOOKS.contains(fileName)) {
      promise.reject("INVALID_BOOK", "Unsupported bundled EPUB: \$fileName")
      return
    }
    executor.execute {
      try {
        val booksDir = File(reactApplicationContext.cacheDir, "books")
        if (!booksDir.exists()) booksDir.mkdirs()
        val outFile = File(booksDir, fileName)
        val tmpFile = File(booksDir, "\$fileName.tmp")
        reactApplicationContext.assets.open("books/\$fileName").use { input ->
          FileOutputStream(tmpFile).use { output ->
            input.copyTo(output, 65536)
          }
        }
        if (outFile.exists()) outFile.delete()
        if (!tmpFile.renameTo(outFile)) {
          tmpFile.copyTo(outFile, overwrite = true)
          tmpFile.delete()
        }
        promise.resolve("file://\${outFile.absolutePath}")
      } catch (t: Throwable) {
        Log.e(TAG, "Failed extracting EPUB \$fileName", t)
        promise.reject("BOOK_EXTRACT_ERROR", t.message, t)
      }
    }
  }

  override fun invalidate() {
    super.invalidate()
    if (NamMinhTtsBridge.activeModule === this) {
      NamMinhTtsBridge.activeModule = null
    }
    currentGen.incrementAndGet()
    pausedFlag.set(false)
    stopActiveTrack()
    abandonAudioFocus()
    stopForegroundPlayback()
    synchronized(sessionLock) {
      for (sess in sessions.values) {
        runCatching { sess.close() }
      }
      sessions.clear()
    }
    runCatching { executor.shutdownNow() }
  }
}
`;

const NAM_MINH_TTS_PACKAGE_KT = `package vn.lichamduong.app.tts

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class NamMinhTtsPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(NamMinhTtsModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;

const withOnnxTtsAssetsAndNative = (config) =>
  withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const platformProjectRoot = modConfig.modRequest.platformProjectRoot;

      // Remove legacy static MP3 assets so Option A produces a slim APK/AAB
      const legacyMp3Dir = path.join(platformProjectRoot, 'app', 'src', 'main', 'assets', 'nam-minh');
      if (fs.existsSync(legacyMp3Dir)) {
        fs.rmSync(legacyMp3Dir, { recursive: true, force: true });
      }

      const destTtsDir = path.join(platformProjectRoot, 'app', 'src', 'main', 'assets', 'tts');
      fs.mkdirSync(destTtsDir, { recursive: true });
      const bundledModels = [];
      for (const modelName of MODEL_FILENAMES) {
        const srcModel = resolveOnnxModelPath(projectRoot, modelName);
        const destModel = path.join(destTtsDir, modelName);
        fs.copyFileSync(srcModel, destModel);
        bundledModels.push(`${modelName} (${fs.statSync(destModel).size} bytes)`);
      }

      const destBooksDir = path.join(platformProjectRoot, 'app', 'src', 'main', 'assets', 'books');
      fs.mkdirSync(destBooksDir, { recursive: true });
      for (const bookName of BOOK_FILENAMES) {
        const srcBook = resolveBundledBookPath(projectRoot, bookName);
        fs.copyFileSync(srcBook, path.join(destBooksDir, bookName));
      }

      const javaTtsDir = path.join(
        platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        'vn',
        'lichamduong',
        'app',
        'tts'
      );
      fs.mkdirSync(javaTtsDir, { recursive: true });
      fs.writeFileSync(path.join(javaTtsDir, 'NamMinhTtsModule.kt'), NAM_MINH_TTS_MODULE_KT, 'utf8');
      fs.writeFileSync(path.join(javaTtsDir, 'NamMinhTtsPackage.kt'), NAM_MINH_TTS_PACKAGE_KT, 'utf8');

      console.log(
        `[withAndroidReleaseConfig] Bundled ONNX models: ${bundledModels.join(', ')} & NamMinhTtsModule`
      );
      return modConfig;
    },
  ]);

const withMainApplicationTtsPackage = (config) =>
  withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes(TTS_PACKAGE_LINE)) {
      contents = contents.replace(
        'PackageList(this).packages.apply {',
        `PackageList(this).packages.apply {\n          ${TTS_PACKAGE_LINE}`
      );
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

const withR8GradleProperties = (config) =>
  withGradleProperties(config, (modConfig) => {
    const entries = {
      'android.enableMinifyInReleaseBuilds': 'true',
      'android.enableShrinkResourcesInReleaseBuilds': 'true',
    };
    for (const [key, value] of Object.entries(entries)) {
      const existing = modConfig.modResults.find(
        (item) => item.type === 'property' && item.key === key
      );
      if (existing) {
        existing.value = value;
      } else {
        modConfig.modResults.push({ type: 'property', key, value });
      }
    }
    return modConfig;
  });

const withReleaseSigningAndOnnxDeps = (config) =>
  withAppBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language !== 'groovy') {
      throw new Error(`Expected Groovy app/build.gradle, got ${modConfig.modResults.language}`);
    }

    let contents = modConfig.modResults.contents.replace(
      'getDefaultProguardFile("proguard-android.txt")',
      'getDefaultProguardFile("proguard-android-optimize.txt")'
    );

    if (!contents.includes('onnxruntime-android')) {
      contents = contents.replace(
        'implementation("com.facebook.react:react-android")',
        `implementation("com.facebook.react:react-android")\n    ${ONNX_DEP}`
      );
    }

    if (!contents.includes(MARKER)) {
      const snippet = `
${MARKER}
android {
    androidResources {
        noCompress += ["webp"]
    }
    signingConfigs {
        releaseUpload {
            if (project.hasProperty("LAD_UPLOAD_STORE_FILE")) {
                storeFile file(project.property("LAD_UPLOAD_STORE_FILE"))
                storePassword project.property("LAD_UPLOAD_STORE_PASSWORD")
                keyAlias project.property("LAD_UPLOAD_KEY_ALIAS")
                keyPassword project.property("LAD_UPLOAD_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            signingConfig project.hasProperty("LAD_UPLOAD_STORE_FILE") ? signingConfigs.releaseUpload : signingConfigs.debug
        }
    }
}
`;
      contents = `${contents.trimEnd()}\n${snippet}`;
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });

const withR8ProguardRules = (config) =>
  withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const proguardPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro'
      );
      const existing = fs.existsSync(proguardPath)
        ? fs.readFileSync(proguardPath, 'utf8')
        : '';
      if (existing.includes(PROGUARD_MARKER)) {
        return modConfig;
      }

      const rulesSnippet = `
${PROGUARD_MARKER}
# Preserve Native NamMinhTts bridge, ONNX Runtime JNI, and optional @expo/dom-webview fallback
-keep class vn.lichamduong.app.tts.** { *; }
-keep class ai.onnxruntime.** { *; }
-dontwarn ai.onnxruntime.**
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class expo.modules.webview.** { *; }
`;
      fs.writeFileSync(proguardPath, `${existing.trimEnd()}\n${rulesSnippet}`, 'utf8');
      return modConfig;
    },
  ]);

const withCleanEdgeToEdgeStyles = (config) =>
  withAndroidStyles(config, (modConfig) => {
    const styles = modConfig.modResults?.resources?.style;
    if (!Array.isArray(styles)) {
      return modConfig;
    }
    for (const style of styles) {
      if (style.$?.name === 'AppTheme' && Array.isArray(style.item)) {
        style.item = style.item.filter(
          (item) =>
            item.$?.name !== 'android:statusBarColor' &&
            item.$?.name !== 'android:navigationBarColor'
        );
      }
    }
    return modConfig;
  });

const withAndroidAdaptiveOrientation = (config) =>
  withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    if (!Array.isArray(manifest['uses-permission'])) {
      manifest['uses-permission'] = [];
    }
    for (const perm of [
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
      'android.permission.WAKE_LOCK',
    ]) {
      const exists = manifest['uses-permission'].some((p) => p.$?.['android:name'] === perm);
      if (!exists) {
        manifest['uses-permission'].push({ $: { 'android:name': perm } });
      }
    }

    const application = manifest.application?.[0];
    if (!application) {
      return modConfig;
    }
    if (Array.isArray(application.activity)) {
      for (const activity of application.activity) {
        if (activity.$?.['android:name'] === '.MainActivity') {
          delete activity.$['android:screenOrientation'];
        }
      }
    }
    if (!Array.isArray(application.service)) {
      application.service = [];
    }
    const svcName = 'vn.lichamduong.app.tts.NamMinhTtsService';
    if (!application.service.some((s) => s.$?.['android:name'] === svcName)) {
      application.service.push({
        $: {
          'android:name': svcName,
          'android:exported': 'false',
          'android:foregroundServiceType': 'mediaPlayback',
        },
      });
    }
    return modConfig;
  });

module.exports = function withAndroidReleaseConfig(config) {
  config = withOnnxTtsAssetsAndNative(config);
  config = withMainApplicationTtsPackage(config);
  config = withR8GradleProperties(config);
  config = withReleaseSigningAndOnnxDeps(config);
  config = withR8ProguardRules(config);
  config = withCleanEdgeToEdgeStyles(config);
  config = withAndroidAdaptiveOrientation(config);
  return config;
};
