const fs = require('node:fs');
const path = require('node:path');
const {
  IOSConfig,
  withDangerousMod,
  withInfoPlist,
  withXcodeProject,
} = require('expo/config-plugins');

const MODEL_FILENAMES = [
  'tiny-voca-bi-v1-fp16.onnx',
];
const BOOK_FILENAMES = [
  'Dao-Duc-Kinh-81-Chuong.epub',
  'Nam-Hoa-Kinh-33-Thien.epub',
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

static const float kStyleCodebook[4][32] = {
  {-0.73530477f, 0.62627310f, 0.60399079f, -0.78390622f, 1.18291163f, -1.30316448f, 1.05587590f, 1.45666814f, 0.89893097f, 0.06310793f, 0.12720476f, -2.23141742f, -0.11764661f, 0.78595126f, -0.53969282f, -0.89608860f, 0.47697619f, 0.00450214f, -1.00599468f, 1.57744145f, 0.26852605f, 1.04317904f, -1.99254370f, 0.12485208f, 0.27524903f, 0.17069229f, 0.95925754f, -1.86931717f, -1.94593370f, 1.60596764f, 0.68681842f, 0.39559415f},
  {0.00202446f, -0.83654070f, 0.08724534f, -0.64344931f, -0.10566740f, 0.15672071f, -0.34107617f, -1.60202956f, 0.23233014f, 0.68618155f, 1.12215054f, -0.30973402f, 0.38584319f, 0.15875299f, -0.20729397f, -0.87371075f, -1.18912292f, -1.15480340f, -2.47206616f, 0.77793789f, 1.95779967f, 0.38729298f, -0.03431110f, 0.12241460f, -0.39294052f, 1.70149231f, 1.50788391f, 0.21415208f, 1.88494134f, -0.82527703f, 0.10693596f, -1.55106390f},
  {1.66450620f, 0.14249629f, 1.32229853f, 1.76253510f, -0.54639858f, -0.07178604f, 0.81097877f, -2.18481588f, -0.73699993f, 0.59669423f, 0.51327890f, -2.13561535f, 0.21226263f, -0.30129701f, -0.24049702f, 0.27994290f, -0.86065787f, -0.01977568f, 0.96355242f, -2.01714182f, 0.16970913f, 1.21546793f, -1.71108007f, -0.51803792f, 1.46972370f, 0.62633735f, -1.22135127f, 0.40633288f, 1.44912219f, 1.79158115f, 1.60843480f, 0.54794055f},
  {-1.73462439f, 0.22606239f, -1.32401884f, 0.79205126f, 0.64500064f, 0.84112948f, 0.65515620f, -0.75617039f, -0.07552781f, 0.71778113f, 0.62282771f, 0.92377681f, -0.08932221f, 0.53748453f, -0.90415752f, -0.32012019f, -1.09350634f, -1.31711149f, -1.34243691f, -0.76421487f, -0.05254991f, -0.52922159f, 0.30614272f, 0.96815276f, -1.19435871f, -0.03788394f, -0.21762836f, -0.42733526f, 0.29446781f, 0.19432162f, -0.16853632f, -2.12148952f}
};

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
- (nullable NSData *)synthesizeBilingualWithPhonemeData:(NSData *)phonemeData
                                               toneData:(NSData *)toneData
                                       lexicalStressData:(NSData *)lexicalStressData
                                                sylData:(NSData *)sylData
                                               langData:(NSData *)langData
                                            isPauseData:(NSData *)isPauseData
                                           stressViData:(NSData *)stressViData
                                     discourseFlagsData:(NSData *)discourseFlagsData
                                              speakerId:(int64_t)speakerId
                                                styleId:(NSInteger)styleId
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

- (nullable NSData *)synthesizeBilingualWithPhonemeData:(NSData *)phonemeData
                                               toneData:(NSData *)toneData
                                       lexicalStressData:(NSData *)lexicalStressData
                                                sylData:(NSData *)sylData
                                               langData:(NSData *)langData
                                            isPauseData:(NSData *)isPauseData
                                           stressViData:(NSData *)stressViData
                                     discourseFlagsData:(NSData *)discourseFlagsData
                                              speakerId:(int64_t)speakerId
                                                styleId:(NSInteger)styleId
                                                  count:(NSUInteger)count
                                                  speed:(float)speed
                                                  pause:(float)pause
                                                  error:(NSError **)error {
  size_t i64Len = (size_t)count * sizeof(int64_t);
  if (count <= 2 || count > 256
      || phonemeData.length != i64Len || toneData.length != i64Len
      || lexicalStressData.length != i64Len || sylData.length != i64Len
      || langData.length != i64Len || isPauseData.length != i64Len) {
    if (error) *error = OrtMakeError(NULL, NULL, @"Dữ liệu âm vị song ngữ đầu vào không hợp lệ.");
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
  NSMutableData *lexBuf = [lexicalStressData mutableCopy];
  NSMutableData *sylBuf = [sylData mutableCopy];
  NSMutableData *langBuf = [langData mutableCopy];
  NSMutableData *pauseMaskBuf = [isPauseData mutableCopy];
  NSMutableData *svBuf = [NSMutableData dataWithLength:(size_t)count * 3 * sizeof(float)];
  if (stressViData.length > 0) {
    memcpy(svBuf.mutableBytes, stressViData.bytes, MIN(stressViData.length, svBuf.length));
  }
  NSMutableData *dfBuf = [NSMutableData dataWithLength:(size_t)count * 12 * sizeof(float)];
  if (discourseFlagsData.length > 0) {
    memcpy(dfBuf.mutableBytes, discourseFlagsData.bytes, MIN(discourseFlagsData.length, dfBuf.length));
  }

  int64_t spkVal = (speakerId == 1) ? 1 : 0;
  NSInteger sIdx = MAX(0, MIN(3, styleId));
  float styleBuf[32];
  memcpy(styleBuf, kStyleCodebook[sIdx], sizeof(styleBuf));
  float speedVal = (float)fmax(0.6, fmin(1.5, speed));
  float pitchShiftVal = 0.0f;
  float pauseVal = (float)fmax(0.6, fmin(1.8, pause));

  const char *inputNames[13];
  OrtValue *inputValues[13] = {NULL};
  size_t inputCount = 0;

  int64_t seqShape[2] = {1, (int64_t)count};
  int64_t svShape[3] = {1, (int64_t)count, 3};
  int64_t dfShape[3] = {1, (int64_t)count, 12};
  int64_t styleShape[2] = {1, 32};
  int64_t scalarShape[1] = {1};

  #define ADD_BI_TENSOR(nameCStr, ptr, byteLen, shapeArr, rank, dtype) do { \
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

  ADD_BI_TENSOR("phoneme_ids", phonemeBuf.mutableBytes, phonemeBuf.length, seqShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  ADD_BI_TENSOR("tone_ids", toneBuf.mutableBytes, toneBuf.length, seqShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  ADD_BI_TENSOR("lexical_stress", lexBuf.mutableBytes, lexBuf.length, seqShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  ADD_BI_TENSOR("syl_pos", sylBuf.mutableBytes, sylBuf.length, seqShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  ADD_BI_TENSOR("lang_id", langBuf.mutableBytes, langBuf.length, seqShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  ADD_BI_TENSOR("is_pause", pauseMaskBuf.mutableBytes, pauseMaskBuf.length, seqShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  ADD_BI_TENSOR("stress_vi", svBuf.mutableBytes, svBuf.length, svShape, 3, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);
  ADD_BI_TENSOR("discourse_flags", dfBuf.mutableBytes, dfBuf.length, dfShape, 3, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);
  ADD_BI_TENSOR("speaker_id", &spkVal, sizeof(spkVal), scalarShape, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64);
  ADD_BI_TENSOR("style_vec", styleBuf, sizeof(styleBuf), styleShape, 2, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);
  ADD_BI_TENSOR("speed", &speedVal, sizeof(speedVal), scalarShape, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);
  ADD_BI_TENSOR("pitch_shift", &pitchShiftVal, sizeof(pitchShiftVal), scalarShape, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);
  ADD_BI_TENSOR("pause", &pauseVal, sizeof(pauseVal), scalarShape, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT);

  #undef ADD_BI_TENSOR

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
    _currentSubtitle = @"Giọng Nam - Vi";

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
  (void)resolvedVoice;
  return @"tiny-voca-bi-v1-fp16";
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
  (void)voiceKey;
  NSString *resolved = @"tiny-voca-bi";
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

RCT_EXPORT_METHOD(speakBilingual:(NSInteger)speakerId
                  styleId:(NSInteger)styleId
                  phonemeIds:(NSArray<NSNumber *> *)phonemeIds
                  toneIds:(NSArray<NSNumber *> *)toneIds
                  lexicalStress:(NSArray<NSNumber *> *)lexicalStress
                  sylPos:(NSArray<NSNumber *> *)sylPos
                  langId:(NSArray<NSNumber *> *)langId
                  isPause:(NSArray<NSNumber *> *)isPause
                  stressVi:(NSArray<NSNumber *> *)stressVi
                  discourseFlags:(NSArray<NSNumber *> *)discourseFlags
                  speed:(double)speed
                  pause:(double)pause
                  joinStart:(NSString *)joinStart
                  joinEnd:(NSString *)joinEnd
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  (void)joinStart;
  (void)joinEnd;
  NSString *voiceKey = (speakerId == 1) ? kVoiceThucDoan : kVoiceNamMinh;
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
  if (count > 256) {
    reject(@"TTS_SPEAK_ERROR", @"Đoạn đọc vượt quá giới hạn 256 ký hiệu.", nil);
    return;
  }

  NSMutableData *pData = [NSMutableData dataWithLength:count * sizeof(int64_t)];
  NSMutableData *tData = [NSMutableData dataWithLength:count * sizeof(int64_t)];
  NSMutableData *lsData = [NSMutableData dataWithLength:count * sizeof(int64_t)];
  NSMutableData *sData = [NSMutableData dataWithLength:count * sizeof(int64_t)];
  NSMutableData *lData = [NSMutableData dataWithLength:count * sizeof(int64_t)];
  NSMutableData *ipData = [NSMutableData dataWithLength:count * sizeof(int64_t)];
  NSMutableData *svData = [NSMutableData dataWithLength:count * 3 * sizeof(float)];
  NSMutableData *dfData = [NSMutableData dataWithLength:count * 12 * sizeof(float)];

  int64_t *pPtr = (int64_t *)pData.mutableBytes;
  int64_t *tPtr = (int64_t *)tData.mutableBytes;
  int64_t *lsPtr = (int64_t *)lsData.mutableBytes;
  int64_t *sPtr = (int64_t *)sData.mutableBytes;
  int64_t *lPtr = (int64_t *)lData.mutableBytes;
  int64_t *ipPtr = (int64_t *)ipData.mutableBytes;
  for (NSUInteger i = 0; i < count; i++) {
    pPtr[i] = phonemeIds[i].longLongValue;
    tPtr[i] = i < toneIds.count ? toneIds[i].longLongValue : 0;
    lsPtr[i] = i < lexicalStress.count ? lexicalStress[i].longLongValue : 0;
    sPtr[i] = i < sylPos.count ? sylPos[i].longLongValue : 3;
    lPtr[i] = i < langId.count ? langId[i].longLongValue : 0;
    ipPtr[i] = i < isPause.count ? isPause[i].longLongValue : 0;
  }

  float *svPtr = (float *)svData.mutableBytes;
  NSUInteger svCount = count * 3;
  for (NSUInteger i = 0; i < svCount; i++) {
    svPtr[i] = i < stressVi.count ? stressVi[i].floatValue : 0.0f;
  }
  float *dfPtr = (float *)dfData.mutableBytes;
  NSUInteger dfCount = count * 12;
  for (NSUInteger i = 0; i < dfCount; i++) {
    dfPtr[i] = i < discourseFlags.count ? discourseFlags[i].floatValue : 0.0f;
  }

  dispatch_async(self.ttsQueue, ^{
    @synchronized(self.stateLock) {
      if (myGen != self.generation) {
        resolve(@"stopped");
        return;
      }
    }

    NSError *err = nil;
    NamMinhOrtSession *sess = [self sessionForVoice:voiceKey error:&err];
    if (!sess) {
      reject(@"TTS_SPEAK_ERROR", err.localizedDescription ?: @"Không tải được mô hình giọng đọc.", err);
      return;
    }

    NSData *rawAudio = [sess synthesizeBilingualWithPhonemeData:pData
                                                        toneData:tData
                                               lexicalStressData:lsData
                                                         sylData:sData
                                                        langData:lData
                                                     isPauseData:ipData
                                                    stressViData:svData
                                              discourseFlagsData:dfData
                                                       speakerId:(speakerId == 1 ? 1 : 0)
                                                         styleId:styleId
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

    AVAudioFrameCount totalFrames = (AVAudioFrameCount)(sampleCount + 2400);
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
    memset(dst + sampleCount, 0, 2400 * sizeof(float));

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
  self.currentSubtitle = subtitle.length ? subtitle : @"Giọng Nam - Vi";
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
  NSSet<NSString *> *allowed = [NSSet setWithObjects:@"Dao-Duc-Kinh-81-Chuong.epub", @"Nam-Hoa-Kinh-33-Thien.epub", nil];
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

      for (const existing of fs.readdirSync(appSourceDir)) {
        if (existing.endsWith('.onnx')) {
          fs.rmSync(path.join(appSourceDir, existing), { force: true });
        }
      }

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
