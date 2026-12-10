const fs = require('node:fs');
const path = require('node:path');
const {
  IOSConfig,
  withDangerousMod,
  withInfoPlist,
  withXcodeProject,
} = require('expo/config-plugins');

const MODEL_FILENAMES = [
  'nam-minh-daogia-v1-fp16.onnx',
  'thuc-doan-sach-hien-dai-fp16.onnx',
];
const BOOK_FILENAMES = [
  'Dao-Duc-Kinh-81-Chuong.epub',
  'Nam-Hoa-Kinh-22-Thien.epub',
];

function resolveAssetPath(projectRoot, subdir, fileName, minBytes) {
  const candidates = [
    path.resolve(projectRoot, 'build', subdir, fileName),
    `D:/công việc/Lich van nien/build/${subdir}/${fileName}`,
    path.resolve(projectRoot, 'docs', fileName),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).size > minBytes) {
      return candidate;
    }
  }
  throw new Error(
    `Missing iOS bundled ${subdir} asset (${fileName}). Checked: ${candidates.join(', ')}`
  );
}

const NAM_MINH_TTS_H = `#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

@interface NamMinhTtsModule : RCTEventEmitter <RCTBridgeModule>
@end
`;

const NAM_MINH_TTS_M = String.raw`#import "NamMinhTtsModule.h"

#import <AVFoundation/AVFoundation.h>
#import <MediaPlayer/MediaPlayer.h>
#import <math.h>
#import <string.h>

#if __has_include(<onnxruntime/onnxruntime_c_api.h>)
#include <onnxruntime/onnxruntime_c_api.h>
#else
#include "onnxruntime_c_api.h"
#endif

static NSString *const kVoiceNamMinh = @"nam-minh";
static NSString *const kVoiceThucDoan = @"thuc-doan";
static double const kSampleRate = 24000.0;

static NSError *OrtMakeError(const OrtApi *api, OrtStatus *status, NSString *fallback) {
  NSString *msg = fallback;
  if (status != NULL && api != NULL) {
    const char *raw = api->GetErrorMessage(status);
    if (raw != NULL && raw[0] != '\0') {
      msg = [NSString stringWithUTF8String:raw] ?: fallback;
    }
    api->ReleaseStatus(status);
  }
  return [NSError errorWithDomain:@"NamMinhTts"
                             code:1
                         userInfo:@{NSLocalizedDescriptionKey: msg}];
}

static void OrtReleaseInputs(const OrtApi *api, OrtValue **values, size_t count, OrtMemoryInfo *memInfo) {
  if (api != NULL) {
    for (size_t i = 0; i < count; i++) {
      if (values[i] != NULL) {
        api->ReleaseValue(values[i]);
        values[i] = NULL;
      }
    }
    if (memInfo != NULL) {
      api->ReleaseMemoryInfo(memInfo);
    }
  }
}

@interface NamMinhOrtSession : NSObject
- (nullable instancetype)initWithApi:(const OrtApi *)api
                                 env:(OrtEnv *)env
                           modelPath:(NSString *)modelPath
                               error:(NSError **)error;
- (nullable NSData *)synthesizeWithPhonemeData:(NSData *)phonemeData
                                      toneData:(NSData *)toneData
                                       sylData:(NSData *)sylData
                                    stressData:(NSData *)stressData
                                         count:(NSUInteger)count
                                         speed:(float)speed
                                         pause:(float)pause
                                         error:(NSError **)error;
@end

@implementation NamMinhOrtSession {
  const OrtApi *_api;
  OrtSession *_session;
  NSSet<NSString *> *_inputNames;
  NSString *_outputName;
}

- (nullable instancetype)initWithApi:(const OrtApi *)api
                                 env:(OrtEnv *)env
                           modelPath:(NSString *)modelPath
                               error:(NSError **)error {
  self = [super init];
  if (!self) return nil;

  _api = api;
  if (!_api || !env) {
    if (error) *error = OrtMakeError(NULL, NULL, @"Không khởi tạo được ONNX Runtime C API.");
    return nil;
  }

  OrtSessionOptions *options = NULL;
  OrtStatus *status = _api->CreateSessionOptions(&options);
  if (status != NULL) {
    if (error) *error = OrtMakeError(_api, status, @"Không tạo được OrtSessionOptions.");
    return nil;
  }

  status = _api->SetIntraOpNumThreads(options, 2);
  if (status != NULL) {
    _api->ReleaseSessionOptions(options);
    if (error) *error = OrtMakeError(_api, status, @"Không đặt được số luồng ONNX Runtime.");
    return nil;
  }

  status = _api->SetSessionGraphOptimizationLevel(options, ORT_ENABLE_ALL);
  if (status != NULL) {
    _api->ReleaseSessionOptions(options);
    if (error) *error = OrtMakeError(_api, status, @"Không đặt được mức tối ưu ONNX Runtime.");
    return nil;
  }

  status = _api->CreateSession(env, modelPath.UTF8String, options, &_session);
  _api->ReleaseSessionOptions(options);
  if (status != NULL) {
    if (error) *error = OrtMakeError(_api, status, @"Không nạp được mô hình giọng đọc ONNX.");
    return nil;
  }

  OrtAllocator *allocator = NULL;
  status = _api->GetAllocatorWithDefaultOptions(&allocator);
  if (status != NULL) {
    if (error) *error = OrtMakeError(_api, status, @"Không lấy được OrtAllocator.");
    return nil;
  }

  size_t inputCount = 0;
  status = _api->SessionGetInputCount(_session, &inputCount);
  if (status != NULL) {
    if (error) *error = OrtMakeError(_api, status, @"Không đọc được danh sách đầu vào ONNX.");
    return nil;
  }

  NSMutableSet<NSString *> *inNames = [NSMutableSet setWithCapacity:inputCount];
  for (size_t i = 0; i < inputCount; i++) {
    char *name = NULL;
    status = _api->SessionGetInputName(_session, i, allocator, &name);
    if (status != NULL) {
      if (error) *error = OrtMakeError(_api, status, @"Không đọc được tên đầu vào ONNX.");
      return nil;
    }
    if (name != NULL) {
      NSString *str = [NSString stringWithUTF8String:name];
      if (str) [inNames addObject:str];
      OrtStatus *freeSt = _api->AllocatorFree(allocator, name);
      if (freeSt != NULL) _api->ReleaseStatus(freeSt);
    }
  }
  _inputNames = [inNames copy];

  size_t outputCount = 0;
  status = _api->SessionGetOutputCount(_session, &outputCount);
  if (status != NULL) {
    if (error) *error = OrtMakeError(_api, status, @"Không đọc được danh sách đầu ra ONNX.");
    return nil;
  }

  NSString *chosenOutput = @"audio";
  for (size_t i = 0; i < outputCount; i++) {
    char *name = NULL;
    status = _api->SessionGetOutputName(_session, i, allocator, &name);
    if (status != NULL) {
      if (error) *error = OrtMakeError(_api, status, @"Không đọc được tên đầu ra ONNX.");
      return nil;
    }
    if (name != NULL) {
      NSString *str = [NSString stringWithUTF8String:name];
      if (i == 0 && str.length > 0) chosenOutput = str;
      if ([str isEqualToString:@"audio"]) chosenOutput = @"audio";
      OrtStatus *freeSt = _api->AllocatorFree(allocator, name);
      if (freeSt != NULL) _api->ReleaseStatus(freeSt);
    }
  }
  _outputName = chosenOutput;
  return self;
}

- (void)dealloc {
  if (_api && _session) {
    _api->ReleaseSession(_session);
    _session = NULL;
  }
}

- (nullable NSData *)synthesizeWithPhonemeData:(NSData *)phonemeData
                                      toneData:(NSData *)toneData
                                       sylData:(NSData *)sylData
                                    stressData:(NSData *)stressData
                                         count:(NSUInteger)count
                                         speed:(float)speed
                                         pause:(float)pause
                                         error:(NSError **)error {
  if (count <= 2 || phonemeData.length != count * sizeof(int64_t)
      || toneData.length != phonemeData.length
      || sylData.length != phonemeData.length) {
    if (error) *error = OrtMakeError(NULL, NULL, @"Dữ liệu âm vị đầu vào không hợp lệ.");
    return nil;
  }

  OrtMemoryInfo *memInfo = NULL;
  OrtStatus *status = _api->CreateCpuMemoryInfo(OrtArenaAllocator, OrtMemTypeDefault, &memInfo);
  if (status != NULL) {
    if (error) *error = OrtMakeError(_api, status, @"Không tạo được OrtMemoryInfo.");
    return nil;
  }

  NSMutableData *phonemeBuf = [phonemeData mutableCopy];
  NSMutableData *toneBuf = [toneData mutableCopy];
  NSMutableData *sylBuf = [sylData mutableCopy];
  size_t expectedStressBytes = (size_t)count * 3 * sizeof(float);
  NSMutableData *stressBuf = [NSMutableData dataWithLength:expectedStressBytes];
  if (stressData.length > 0) {
    size_t copyLen = MIN(stressData.length, expectedStressBytes);
    memcpy(stressBuf.mutableBytes, stressData.bytes, copyLen);
  }

  int64_t voiceIdVal = 0;
  float speedVal = (float)fmax(0.6, fmin(1.5, speed));
  float pitchShiftVal = 0.0f;
  float pauseVal = (float)fmax(0.6, fmin(1.8, pause));

  const char *inputNames[8];
  OrtValue *inputValues[8] = {NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL};
  size_t inputCount = 0;

  int64_t seqShape[2] = {1, (int64_t)count};
  int64_t stressShape[3] = {1, (int64_t)count, 3};
  int64_t scalarShape[1] = {1};

  #define ADD_TENSOR(nameCStr, ptr, byteLen, shapeArr, rank, dtype) do { \
    OrtValue *tVal = NULL; \
    OrtStatus *st = _api->CreateTensorWithDataAsOrtValue( \
      memInfo, (void *)(ptr), (byteLen), (shapeArr), (rank), (dtype), &tVal); \
    if (st != NULL) { \
      OrtReleaseInputs(_api, inputValues, inputCount, memInfo); \
      if (error) *error = OrtMakeError(_api, st, @"Không tạo được tensor đầu vào ONNX."); \
      return nil; \
    } \
    inputNames[inputCount] = (nameCStr); \
    inputValues[inputCount] = tVal; \
    inputCount++; \
  } while (0)

  ADD_TENSOR("phoneme_ids", phonemeBuf.mutableBytes, phonemeBuf.length, seqShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  ADD_TENSOR("tone_ids", toneBuf.mutableBytes, toneBuf.length, seqShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  ADD_TENSOR("syl_pos", sylBuf.mutableBytes, sylBuf.length, seqShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);

  if ([_inputNames containsObject:@"stress"]) {
    ADD_TENSOR("stress", stressBuf.mutableBytes, stressBuf.length, stressShape, 3, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);
  }
  if ([_inputNames containsObject:@"voice_id"]) {
    ADD_TENSOR("voice_id", &voiceIdVal, sizeof(voiceIdVal), scalarShape, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  }
  if ([_inputNames containsObject:@"speed"]) {
    ADD_TENSOR("speed", &speedVal, sizeof(speedVal), scalarShape, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);
  }
  if ([_inputNames containsObject:@"pitch_shift"]) {
    ADD_TENSOR("pitch_shift", &pitchShiftVal, sizeof(pitchShiftVal), scalarShape, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);
  }
  if ([_inputNames containsObject:@"pause"]) {
    ADD_TENSOR("pause", &pauseVal, sizeof(pauseVal), scalarShape, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);
  }

  #undef ADD_TENSOR

  const char *outNameCStr = _outputName.UTF8String;
  OrtValue *outputValue = NULL;
  status = _api->Run(_session,
                     NULL,
                     inputNames,
                     (const OrtValue *const *)inputValues,
                     inputCount,
                     &outNameCStr,
                     1,
                     &outputValue);
  OrtReleaseInputs(_api, inputValues, inputCount, memInfo);

  if (status != NULL || outputValue == NULL) {
    if (outputValue) _api->ReleaseValue(outputValue);
    if (error) *error = OrtMakeError(_api, status, @"Không tổng hợp được giọng đọc ONNX.");
    return nil;
  }

  OrtTensorTypeAndShapeInfo *typeInfo = NULL;
  status = _api->GetTensorTypeAndShape(outputValue, &typeInfo);
  if (status != NULL || typeInfo == NULL) {
    if (typeInfo) _api->ReleaseTensorTypeAndShapeInfo(typeInfo);
    _api->ReleaseValue(outputValue);
    if (error) *error = OrtMakeError(_api, status, @"Không đọc được kích thước âm thanh đầu ra.");
    return nil;
  }

  size_t elemCount = 0;
  status = _api->GetTensorShapeElementCount(typeInfo, &elemCount);
  _api->ReleaseTensorTypeAndShapeInfo(typeInfo);
  if (status != NULL || elemCount == 0) {
    _api->ReleaseValue(outputValue);
    if (error) *error = OrtMakeError(_api, status, @"Không đọc được dữ liệu âm thanh đầu ra.");
    return nil;
  }

  float *rawFloats = NULL;
  status = _api->GetTensorMutableData(outputValue, (void **)&rawFloats);
  if (status != NULL || rawFloats == NULL) {
    _api->ReleaseValue(outputValue);
    if (error) *error = OrtMakeError(_api, status, @"Không đọc được bộ đệm âm thanh ONNX.");
    return nil;
  }

  NSData *result = [NSData dataWithBytes:rawFloats length:elemCount * sizeof(float)];
  _api->ReleaseValue(outputValue);
  return result;
}

@end

@interface NamMinhTtsModule ()
@property (nonatomic, strong) dispatch_queue_t ttsQueue;
@property (nonatomic, strong) NSObject *stateLock;
@property (nonatomic, strong) NSObject *sessionLock;
@property (nonatomic, strong) NSMutableDictionary<NSString *, NamMinhOrtSession *> *sessions;
@property (nonatomic, strong) AVAudioEngine *audioEngine;
@property (nonatomic, strong) AVAudioPlayerNode *playerNode;
@property (nonatomic, strong) AVAudioFormat *audioFormat;
@property (nonatomic, strong) dispatch_semaphore_t activePlaySemaphore;
@property (nonatomic, assign) NSInteger generation;
@property (nonatomic, assign) BOOL paused;
@property (nonatomic, assign) BOOL hasListeners;
@property (nonatomic, assign) BOOL remoteCommandsRegistered;
@property (nonatomic, copy) NSString *currentTitle;
@property (nonatomic, copy) NSString *currentSubtitle;
@end

@implementation NamMinhTtsModule {
  const OrtApi *_ortApi;
  OrtEnv *_ortEnv;
}

RCT_EXPORT_MODULE(NamMinhTts);

+ (BOOL)requiresMainQueueSetup {
  return NO;
}

- (instancetype)init {
  self = [super init];
  if (self) {
    _ttsQueue = dispatch_queue_create("vn.lichamduong.namminh.tts", DISPATCH_QUEUE_SERIAL);
    _stateLock = [NSObject new];
    _sessionLock = [NSObject new];
    _sessions = [NSMutableDictionary new];
    _generation = 0;
    _paused = NO;
    _hasListeners = NO;
    _remoteCommandsRegistered = NO;
    _currentTitle = @"Lịch Âm Dương 2027 – Đạo Gia";
    _currentSubtitle = @"Giọng đọc Nam Minh";

    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(handleAudioInterruption:)
                                                 name:AVAudioSessionInterruptionNotification
                                               object:nil];
  }
  return self;
}

- (void)dealloc {
  [[NSNotificationCenter defaultCenter] removeObserver:self];
  [self stopInternal];
  @synchronized(self.sessionLock) {
    [self.sessions removeAllObjects];
    if (_ortApi && _ortEnv) {
      _ortApi->ReleaseEnv(_ortEnv);
      _ortEnv = NULL;
    }
  }
}

- (NSArray<NSString *> *)supportedEvents {
  return @[@"NamMinhTtsAction"];
}

- (void)startObserving {
  self.hasListeners = YES;
}

- (void)stopObserving {
  self.hasListeners = NO;
}

- (void)emitTtsAction:(NSString *)action {
  if (self.hasListeners) {
    [self sendEventWithName:@"NamMinhTtsAction" body:action];
  }
}

- (NSString *)resolveVoiceKey:(NSString *)voiceKey {
  return [voiceKey isEqualToString:kVoiceThucDoan] ? kVoiceThucDoan : kVoiceNamMinh;
}

- (NSString *)modelFileStemForVoice:(NSString *)resolvedVoice {
  return [resolvedVoice isEqualToString:kVoiceThucDoan]
    ? @"thuc-doan-sach-hien-dai-fp16"
    : @"nam-minh-daogia-v1-fp16";
}

- (NSString *)bundledModelPathForVoice:(NSString *)resolvedVoice {
  NSString *stem = [self modelFileStemForVoice:resolvedVoice];
  NSBundle *bundle = [NSBundle mainBundle];
  NSString *path = [bundle pathForResource:stem ofType:@"onnx" inDirectory:@"tts"];
  if (!path) {
    path = [bundle pathForResource:stem ofType:@"onnx"];
  }
  return path;
}

- (NamMinhOrtSession *)sessionForVoice:(NSString *)voiceKey error:(NSError **)error {
  NSString *resolved = [self resolveVoiceKey:voiceKey];
  @synchronized(self.sessionLock) {
    NamMinhOrtSession *existing = self.sessions[resolved];
    if (existing) {
      return existing;
    }

    if (!_ortApi) {
      const OrtApiBase *base = OrtGetApiBase();
      _ortApi = base ? base->GetApi(ORT_API_VERSION) : NULL;
      if (!_ortApi) {
        if (error) *error = OrtMakeError(NULL, NULL, @"Không khởi tạo được ONNX Runtime C API.");
        return nil;
      }
    }

    if (!_ortEnv) {
      OrtStatus *status = _ortApi->CreateEnv(ORT_LOGGING_LEVEL_WARNING, "LichAmDuongTts", &_ortEnv);
      if (status != NULL) {
        if (error) *error = OrtMakeError(_ortApi, status, @"Không khởi tạo được OrtEnv.");
        return nil;
      }
    }

    NSString *modelPath = [self bundledModelPathForVoice:resolved];
    if (!modelPath) {
      if (error) {
        *error = [NSError errorWithDomain:@"NamMinhTts"
                                     code:404
                                 userInfo:@{NSLocalizedDescriptionKey: [NSString stringWithFormat:@"Không tìm thấy mô hình giọng đọc (%@).", resolved]}];
      }
      return nil;
    }

    NamMinhOrtSession *session = [[NamMinhOrtSession alloc] initWithApi:_ortApi
                                                                    env:_ortEnv
                                                              modelPath:modelPath
                                                                  error:error];
    if (!session) {
      return nil;
    }
    self.sessions[resolved] = session;
    return session;
  }
}

- (void)ensureAudioSessionActive:(BOOL)active {
  NSError *err = nil;
  AVAudioSession *session = [AVAudioSession sharedInstance];
  if (active) {
    [session setCategory:AVAudioSessionCategoryPlayback
                    mode:AVAudioSessionModeSpokenAudio
                 options:0
                   error:&err];
    [session setActive:YES error:&err];
  } else {
    [session setActive:NO withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:&err];
  }
}

- (BOOL)ensureAudioEngineStarted:(NSError **)error {
  if (!self.audioFormat) {
    self.audioFormat = [[AVAudioFormat alloc] initWithCommonFormat:AVAudioPCMFormatFloat32
                                                        sampleRate:kSampleRate
                                                          channels:1
                                                       interleaved:NO];
  }
  if (!self.audioEngine) {
    self.audioEngine = [AVAudioEngine new];
    self.playerNode = [AVAudioPlayerNode new];
    [self.audioEngine attachNode:self.playerNode];
    [self.audioEngine connect:self.playerNode to:self.audioEngine.mainMixerNode format:self.audioFormat];
  }
  if (!self.audioEngine.isRunning) {
    [self.audioEngine prepare];
    if (![self.audioEngine startAndReturnError:error]) {
      return NO;
    }
  }
  return YES;
}

- (void)stopPlayerNodeAndSignal {
  @synchronized(self.stateLock) {
    if (self.playerNode) {
      [self.playerNode stop];
    }
    dispatch_semaphore_t sema = self.activePlaySemaphore;
    if (sema) {
      dispatch_semaphore_signal(sema);
    }
  }
}

- (void)stopInternal {
  @synchronized(self.stateLock) {
    self.generation += 1;
    self.paused = NO;
  }
  [self stopPlayerNodeAndSignal];
}

- (void)setupRemoteCommandsIfNeeded {
  if (self.remoteCommandsRegistered) {
    return;
  }
  self.remoteCommandsRegistered = YES;
  dispatch_async(dispatch_get_main_queue(), ^{
    MPRemoteCommandCenter *rcc = [MPRemoteCommandCenter sharedCommandCenter];
    __weak typeof(self) weakSelf = self;
    [rcc.playCommand setEnabled:YES];
    [rcc.playCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent * _Nonnull event) {
      __strong typeof(weakSelf) strongSelf = weakSelf;
      if (!strongSelf) return MPRemoteCommandHandlerStatusCommandFailed;
      [strongSelf resume];
      [strongSelf emitTtsAction:@"resume"];
      return MPRemoteCommandHandlerStatusSuccess;
    }];

    [rcc.pauseCommand setEnabled:YES];
    [rcc.pauseCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent * _Nonnull event) {
      __strong typeof(weakSelf) strongSelf = weakSelf;
      if (!strongSelf) return MPRemoteCommandHandlerStatusCommandFailed;
      [strongSelf pause];
      [strongSelf emitTtsAction:@"pause"];
      return MPRemoteCommandHandlerStatusSuccess;
    }];

    [rcc.togglePlayPauseCommand setEnabled:YES];
    [rcc.togglePlayPauseCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent * _Nonnull event) {
      __strong typeof(weakSelf) strongSelf = weakSelf;
      if (!strongSelf) return MPRemoteCommandHandlerStatusCommandFailed;
      BOOL isPaused = NO;
      @synchronized(strongSelf.stateLock) {
        isPaused = strongSelf.paused;
      }
      if (isPaused) {
        [strongSelf resume];
        [strongSelf emitTtsAction:@"resume"];
      } else {
        [strongSelf pause];
        [strongSelf emitTtsAction:@"pause"];
      }
      return MPRemoteCommandHandlerStatusSuccess;
    }];

    [rcc.stopCommand setEnabled:YES];
    [rcc.stopCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent * _Nonnull event) {
      __strong typeof(weakSelf) strongSelf = weakSelf;
      if (!strongSelf) return MPRemoteCommandHandlerStatusCommandFailed;
      [strongSelf stop];
      [strongSelf emitTtsAction:@"stop"];
      return MPRemoteCommandHandlerStatusSuccess;
    }];
  });
}

- (void)handleAudioInterruption:(NSNotification *)notification {
  NSNumber *typeVal = notification.userInfo[AVAudioSessionInterruptionTypeKey];
  if (!typeVal) return;
  AVAudioSessionInterruptionType type = (AVAudioSessionInterruptionType)typeVal.unsignedIntegerValue;
  if (type == AVAudioSessionInterruptionTypeBegan) {
    [self pause];
    [self emitTtsAction:@"pause"];
  }
}

RCT_EXPORT_METHOD(warmup:(NSString *)voiceKey
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  NSString *resolved = [self resolveVoiceKey:voiceKey];
  dispatch_async(self.ttsQueue, ^{
    NSError *err = nil;
    NamMinhOrtSession *sess = [self sessionForVoice:resolved error:&err];
    if (!sess) {
      reject(@"TTS_WARMUP_ERROR", err.localizedDescription ?: @"Không khởi tạo được giọng đọc.", err);
      return;
    }
    resolve(@(YES));
  });
}

RCT_EXPORT_METHOD(speak:(NSString *)voiceKey
                  phonemeIds:(NSArray<NSNumber *> *)phonemeIds
                  toneIds:(NSArray<NSNumber *> *)toneIds
                  sylPos:(NSArray<NSNumber *> *)sylPos
                  stressFlat:(NSArray<NSNumber *> *)stressFlat
                  speed:(double)speed
                  pause:(double)pause
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  NSString *resolved = [self resolveVoiceKey:voiceKey];
  NSInteger myGen = 0;
  @synchronized(self.stateLock) {
    self.generation += 1;
    myGen = self.generation;
    self.paused = NO;
  }
  [self stopPlayerNodeAndSignal];

  NSUInteger count = phonemeIds.count;
  if (count <= 2) {
    resolve(@"completed");
    return;
  }

  NSMutableData *pData = [NSMutableData dataWithLength:count * sizeof(int64_t)];
  NSMutableData *tData = [NSMutableData dataWithLength:count * sizeof(int64_t)];
  NSMutableData *sData = [NSMutableData dataWithLength:count * sizeof(int64_t)];
  NSMutableData *stData = [NSMutableData dataWithLength:count * 3 * sizeof(float)];

  int64_t *pPtr = (int64_t *)pData.mutableBytes;
  int64_t *tPtr = (int64_t *)tData.mutableBytes;
  int64_t *sPtr = (int64_t *)sData.mutableBytes;
  for (NSUInteger i = 0; i < count; i++) {
    pPtr[i] = phonemeIds[i].longLongValue;
    tPtr[i] = i < toneIds.count ? toneIds[i].longLongValue : 0;
    sPtr[i] = i < sylPos.count ? sylPos[i].longLongValue : 3;
  }

  float *stPtr = (float *)stData.mutableBytes;
  NSUInteger stressCount = count * 3;
  for (NSUInteger i = 0; i < stressCount; i++) {
    stPtr[i] = i < stressFlat.count ? stressFlat[i].floatValue : ((i % 3 == 0) ? 1.0f : 0.0f);
  }

  dispatch_async(self.ttsQueue, ^{
    @synchronized(self.stateLock) {
      if (myGen != self.generation) {
        resolve(@"stopped");
        return;
      }
    }

    NSError *err = nil;
    NamMinhOrtSession *sess = [self sessionForVoice:resolved error:&err];
    if (!sess) {
      reject(@"TTS_SPEAK_ERROR", err.localizedDescription ?: @"Không tải được mô hình giọng đọc.", err);
      return;
    }

    NSData *rawAudio = [sess synthesizeWithPhonemeData:pData
                                              toneData:tData
                                               sylData:sData
                                            stressData:stData
                                                 count:count
                                                 speed:(float)speed
                                                 pause:(float)pause
                                                 error:&err];
    if (!rawAudio) {
      reject(@"TTS_SPEAK_ERROR", err.localizedDescription ?: @"Không tổng hợp được giọng đọc.", err);
      return;
    }

    @synchronized(self.stateLock) {
      if (myGen != self.generation) {
        resolve(@"stopped");
        return;
      }
    }

    NSUInteger sampleCount = rawAudio.length / sizeof(float);
    if (sampleCount == 0) {
      resolve(@"completed");
      return;
    }

    [self ensureAudioSessionActive:YES];
    if (![self ensureAudioEngineStarted:&err]) {
      reject(@"TTS_SPEAK_ERROR", err.localizedDescription ?: @"Không khởi động được bộ phát âm thanh.", err);
      return;
    }

    AVAudioFrameCount totalFrames = (AVAudioFrameCount)(sampleCount + 2880);
    AVAudioPCMBuffer *pcmBuffer = [[AVAudioPCMBuffer alloc] initWithPCMFormat:self.audioFormat frameCapacity:totalFrames];
    pcmBuffer.frameLength = totalFrames;

    const float *src = (const float *)rawAudio.bytes;
    float *dst = pcmBuffer.floatChannelData[0];
    float peak = 0.0f;
    for (NSUInteger i = 0; i < sampleCount; i++) {
      float s = src[i];
      if (isfinite(s)) {
        float a = fabsf(s);
        if (a > peak) peak = a;
      }
    }
    float gain = (peak > 0.96f) ? (0.96f / peak) : 1.0f;
    for (NSUInteger i = 0; i < sampleCount; i++) {
      float s = src[i];
      float v = isfinite(s) ? (s * gain) : 0.0f;
      if (v > 1.0f) v = 1.0f;
      if (v < -1.0f) v = -1.0f;
      dst[i] = v;
    }
    memset(dst + sampleCount, 0, 2880 * sizeof(float));

    dispatch_semaphore_t sema = dispatch_semaphore_create(0);
    @synchronized(self.stateLock) {
      if (myGen != self.generation) {
        resolve(@"stopped");
        return;
      }
      self.activePlaySemaphore = sema;
    }

    [self.playerNode scheduleBuffer:pcmBuffer
                             atTime:nil
                            options:0
                  completionHandler:^{
                    dispatch_semaphore_signal(sema);
                  }];

    BOOL shouldPauseNow = NO;
    @synchronized(self.stateLock) {
      shouldPauseNow = self.paused;
    }
    if (!shouldPauseNow) {
      [self.playerNode play];
    }

    dispatch_semaphore_wait(sema, DISPATCH_TIME_FOREVER);

    BOOL stopped = NO;
    @synchronized(self.stateLock) {
      if (self.activePlaySemaphore == sema) {
        self.activePlaySemaphore = nil;
      }
      stopped = (myGen != self.generation);
    }
    resolve(stopped ? @"stopped" : @"completed");
  });
}

RCT_EXPORT_METHOD(pause) {
  @synchronized(self.stateLock) {
    self.paused = YES;
    if (self.playerNode && self.playerNode.isPlaying) {
      [self.playerNode pause];
    }
  }
}

RCT_EXPORT_METHOD(resume) {
  @synchronized(self.stateLock) {
    self.paused = NO;
    if (self.playerNode && !self.playerNode.isPlaying && self.audioEngine.isRunning) {
      [self.playerNode play];
    }
  }
}

RCT_EXPORT_METHOD(stop) {
  [self stopInternal];
}

RCT_EXPORT_METHOD(startForegroundPlayback:(NSString *)title
                  subtitle:(NSString *)subtitle
                  isPlaying:(BOOL)isPlaying) {
  [self setupRemoteCommandsIfNeeded];
  self.currentTitle = title.length ? title : @"Lịch Âm Dương 2027 – Đạo Gia";
  self.currentSubtitle = subtitle.length ? subtitle : @"Giọng đọc Nam Minh";
  [self ensureAudioSessionActive:YES];

  dispatch_async(dispatch_get_main_queue(), ^{
    NSMutableDictionary *info = [NSMutableDictionary new];
    info[MPMediaItemPropertyTitle] = self.currentTitle;
    info[MPMediaItemPropertyArtist] = self.currentSubtitle;
    info[MPNowPlayingInfoPropertyPlaybackRate] = isPlaying ? @1.0 : @0.0;
    [MPNowPlayingInfoCenter defaultCenter].nowPlayingInfo = info;
  });
}

RCT_EXPORT_METHOD(stopForegroundPlayback) {
  dispatch_async(dispatch_get_main_queue(), ^{
    [MPNowPlayingInfoCenter defaultCenter].nowPlayingInfo = nil;
  });
  [self ensureAudioSessionActive:NO];
}

RCT_EXPORT_METHOD(extractBundledBook:(NSString *)fileName
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  NSSet<NSString *> *allowed = [NSSet setWithObjects:@"Dao-Duc-Kinh-81-Chuong.epub", @"Nam-Hoa-Kinh-22-Thien.epub", nil];
  if (![allowed containsObject:fileName]) {
    reject(@"INVALID_BOOK", [NSString stringWithFormat:@"Unsupported bundled EPUB: %@", fileName], nil);
    return;
  }

  dispatch_async(self.ttsQueue, ^{
    NSString *stem = [fileName stringByDeletingPathExtension];
    NSBundle *bundle = [NSBundle mainBundle];
    NSString *srcPath = [bundle pathForResource:stem ofType:@"epub" inDirectory:@"books"];
    if (!srcPath) {
      srcPath = [bundle pathForResource:stem ofType:@"epub"];
    }
    if (!srcPath) {
      reject(@"BOOK_NOT_FOUND", [NSString stringWithFormat:@"Không tìm thấy tệp EPUB trong ứng dụng: %@", fileName], nil);
      return;
    }

    NSString *booksDir = [NSTemporaryDirectory() stringByAppendingPathComponent:@"books"];
    NSFileManager *fm = [NSFileManager defaultManager];
    NSError *err = nil;
    if (![fm createDirectoryAtPath:booksDir withIntermediateDirectories:YES attributes:nil error:&err]) {
      reject(@"BOOK_EXTRACT_ERROR", err.localizedDescription ?: @"Không tạo được thư mục tạm.", err);
      return;
    }
    NSString *destPath = [booksDir stringByAppendingPathComponent:fileName];
    if ([fm fileExistsAtPath:destPath]) {
      [fm removeItemAtPath:destPath error:nil];
    }
    if (![fm copyItemAtPath:srcPath toPath:destPath error:&err]) {
      reject(@"BOOK_EXTRACT_ERROR", err.localizedDescription ?: @"Không sao chép được tệp EPUB.", err);
      return;
    }
    resolve([NSURL fileURLWithPath:destPath].absoluteString);
  });
}

@end
`;

const withIosBackgroundAudio = (config) =>
  withInfoPlist(config, (modConfig) => {
    const existing = Array.isArray(modConfig.modResults.UIBackgroundModes)
      ? modConfig.modResults.UIBackgroundModes
      : [];
    if (!existing.includes('audio')) {
      modConfig.modResults.UIBackgroundModes = [...existing, 'audio'];
    }
    return modConfig;
  });

const withIosTtsFilesAndPodfile = (config) =>
  withDangerousMod(config, [
    'ios',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const platformRoot = modConfig.modRequest.platformProjectRoot;
      const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
      const appSourceDir = path.join(platformRoot, projectName);
      fs.mkdirSync(appSourceDir, { recursive: true });

      fs.writeFileSync(path.join(appSourceDir, 'NamMinhTtsModule.h'), NAM_MINH_TTS_H, 'utf8');
      fs.writeFileSync(path.join(appSourceDir, 'NamMinhTtsModule.m'), NAM_MINH_TTS_M, 'utf8');

      for (const modelName of MODEL_FILENAMES) {
        const srcModel = resolveAssetPath(projectRoot, 'tts', modelName, 10_000_000);
        fs.copyFileSync(srcModel, path.join(appSourceDir, modelName));
      }

      for (const bookName of BOOK_FILENAMES) {
        const srcBook = resolveAssetPath(projectRoot, 'books', bookName, 500_000);
        fs.copyFileSync(srcBook, path.join(appSourceDir, bookName));
      }

      const ortLocalDir = path.join(platformRoot, 'Vendor', 'OnnxRuntimeLocal');
      fs.mkdirSync(ortLocalDir, { recursive: true });
      const podspecContent = `Pod::Spec.new do |s|
  s.name = 'OnnxRuntimeLocal'
  s.version = '1.24.4'
  s.summary = 'Vendored Microsoft.ML.OnnxRuntime iOS XCFramework'
  s.homepage = 'https://github.com/microsoft/onnxruntime'
  s.license = { :type => 'MIT' }
  s.author = 'Microsoft'
  s.source = { :git => 'https://github.com/microsoft/onnxruntime.git', :tag => 'v1.24.4' }
  s.ios.deployment_target = '15.1'
  s.vendored_frameworks = 'onnxruntime.xcframework'
  s.static_framework = true
  s.libraries = 'c++', 'z', 'sqlite3'
  s.frameworks = 'Foundation', 'Accelerate', 'Security', 'SystemConfiguration', 'Network'
  s.weak_frameworks = 'CoreML'
end
`;
      fs.writeFileSync(path.join(ortLocalDir, 'OnnxRuntimeLocal.podspec'), podspecContent, 'utf8');

      const podfilePath = path.join(platformRoot, 'Podfile');
      if (fs.existsSync(podfilePath)) {
        let podfile = fs.readFileSync(podfilePath, 'utf8');
        if (!podfile.includes("pod 'OnnxRuntimeLocal'")) {
          if (podfile.includes('use_expo_modules!')) {
            podfile = podfile.replace(
              'use_expo_modules!',
              "use_expo_modules!\n  pod 'OnnxRuntimeLocal', :path => './Vendor/OnnxRuntimeLocal'"
            );
          } else {
            podfile = `${podfile.trimEnd()}\npod 'OnnxRuntimeLocal', :path => './Vendor/OnnxRuntimeLocal'\n`;
          }
          fs.writeFileSync(podfilePath, podfile, 'utf8');
        }
      }

      console.log('[withIosTtsAndBooks] Added iOS NamMinhTtsModule, ONNX models & EPUB resources');
      return modConfig;
    },
  ]);

const withIosXcodeSourcesAndResources = (config) =>
  withXcodeProject(config, (modConfig) => {
    const projectRoot = modConfig.modRequest.projectRoot;
    const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
    const project = modConfig.modResults;
    const target = IOSConfig.XcodeUtils.getApplicationNativeTarget({ project, projectName });

    IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
      filepath: `${projectName}/NamMinhTtsModule.m`,
      groupName: projectName,
      project,
      targetUuid: target.uuid,
    });

    for (const modelName of MODEL_FILENAMES) {
      IOSConfig.XcodeUtils.addResourceFileToGroup({
        filepath: `${projectName}/${modelName}`,
        groupName: projectName,
        isBuildFile: true,
        project,
        targetUuid: target.uuid,
      });
    }

    for (const bookName of BOOK_FILENAMES) {
      IOSConfig.XcodeUtils.addResourceFileToGroup({
        filepath: `${projectName}/${bookName}`,
        groupName: projectName,
        isBuildFile: true,
        project,
        targetUuid: target.uuid,
      });
    }

    return modConfig;
  });

module.exports = function withIosTtsAndBooks(config) {
  config = withIosBackgroundAudio(config);
  config = withIosTtsFilesAndPodfile(config);
  config = withIosXcodeSourcesAndResources(config);
  return config;
};
