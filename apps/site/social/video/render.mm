#include "drawing.h"
#import <Accelerate/Accelerate.h>
#import <CoreImage/CoreImage.h>
C background = "#FFDCAE", foreground = "#962E12";
CGImageRef still;

// Pre-scale once for the settled 240px circle, then draw at integral pixels.
CGImageRef prepareStill(CGImageRef source) {
  CIImage *image = [CIImage imageWithCGImage:source];
  const double scale = 208.0 / CGImageGetWidth(source);
  CIImage *scaled = [image imageByApplyingFilter:@"CILanczosScaleTransform"
                             withInputParameters:@{
                               kCIInputScaleKey : @(scale),
                               kCIInputAspectRatioKey : @1
                             }];
  CIImage *sharp = [scaled imageByApplyingFilter:@"CISharpenLuminance"
                             withInputParameters:@{
                               kCIInputSharpnessKey : @0.55
                             }];
  CIContext *renderer = [CIContext contextWithOptions:nil];
  return [renderer createCGImage:sharp fromRect:CGRectMake(0, 0, 208, 172)];
}
struct Layer {
  double x, y, w, h, r, oldId, newId, exitOpacity, enterOpacity, exitBlur,
      enterBlur;
};
Layer samples[273][7];
void blurPixels(void *buf, int w, int h, int stride, double amount) {
  if (amount <= .4)
    return;
  vector<unsigned char> tmp(stride * h);
  vImage_Buffer a = {buf, (vImagePixelCount)h, (vImagePixelCount)w,
                     (size_t)stride};
  vImage_Buffer b = {tmp.data(), (vImagePixelCount)h, (vImagePixelCount)w,
                     (size_t)stride};
  double target = sqrt(4 * amount * amount + 1);
  int base = max(1, 2 * int((target - 1) / 2) + 1);
  for (int pass = 0; pass < 3; pass++) {
    int k = base + (((target - base) * 1.5 > pass + .5) ? 2 : 0);
    auto error = vImageBoxConvolve_ARGB8888(&a, &b, NULL, 0, 0, k, k, NULL,
                                            kvImageEdgeExtend);
    if (error)
      exit(14);
    swap(a, b);
  }
  memcpy(buf, a.data, stride * h);
}
void content(int kind, int i, double w, double h) {
  if (kind == 9) {
    word("TAFFINE", center(w * .5, h * .5, w * .858, h * .484, 0), foreground,
         0);
  } else if (kind == 10) {
    CGContextTranslateCTM(ctx, w / 2, h / 2);
    CGContextScaleCTM(ctx, 1, -1);
    CGContextSetInterpolationQuality(ctx, kCGInterpolationHigh);
    if (abs(w - 240) < .01 && abs(h - 240) < .01) {
      CGContextDrawImage(ctx, CGRectMake(-104, -86, 208, 172), still);
      return;
    }
    double iw = w * .865,
           ih = h * .865 * CGImageGetHeight(candy) / CGImageGetWidth(candy);
    CGContextDrawImage(ctx, CGRectMake(-iw / 2, -ih / 2, iw, ih), candy);
  } else {
    CGContextScaleCTM(ctx, w / forms[kind].w, h / forms[kind].h);
    face(Kind(kind), timeS, i);
  }
}
// The Taffine layer scales before screen-space blur. Render this in an
// isolated buffer so the filter cannot smear the housing or another layer.
void compose(Box b, int i, int k, double opacity, double blur) {
  if (opacity < .001)
    return;
  if (opacity > .999 && blur < .05) {
    CGContextSaveGState(ctx);
    CGContextTranslateCTM(ctx, b.x, b.y);
    content(k, i, b.w, b.h);
    CGContextRestoreGState(ctx);
    return;
  }
  auto main = ctx;
  int span = ceil(blur * 3) + 4;
  int w = ceil(b.w) + span * 2, h = ceil(b.h) + span * 2;
  ctx = CGBitmapContextCreate(NULL, w, h, 8, 0, space,
                              kCGImageAlphaPremultipliedLast);
  CGContextTranslateCTM(ctx, span, h - span);
  CGContextScaleCTM(ctx, 1, -1);
  CGContextSetLineCap(ctx, kCGLineCapRound);
  CGContextSetLineJoin(ctx, kCGLineJoinRound);
  content(k, i, b.w, b.h);
  CGContextFlush(ctx);
  blurPixels(CGBitmapContextGetData(ctx), w, h,
             CGBitmapContextGetBytesPerRow(ctx), blur);
  auto image = CGBitmapContextCreateImage(ctx);
  CGContextRelease(ctx);
  ctx = main;
  CGContextSaveGState(ctx);
  CGContextSetAlpha(ctx, opacity);
  CGContextTranslateCTM(ctx, b.x - span, b.y - span + h);
  CGContextScaleCTM(ctx, 1, -1);
  CGContextDrawImage(ctx, CGRectMake(0, 0, w, h), image);
  CGContextRestoreGState(ctx);
  CGImageRelease(image);
}
void actor(Layer &s, int i) {
  Box b = center(s.x, s.y, s.w, s.h, min(s.r, min(s.w, s.h) * .5));
  if (b.x >= 1200 || b.y >= 630 || b.x + b.w <= 0 || b.y + b.h <= 0)
    return;
  rect(b, i < 0 ? background : ink);
  CGContextSaveGState(ctx);
  auto clip = CGPathCreateWithRoundedRect(CGRectMake(b.x, b.y, b.w, b.h), b.r,
                                          b.r, NULL);
  CGContextAddPath(ctx, clip);
  CGContextClip(ctx);
  CGPathRelease(clip);
  compose(b, i, s.oldId, s.exitOpacity, s.exitBlur);
  compose(b, i, s.newId, s.enterOpacity, s.enterBlur);
  CGContextRestoreGState(ctx);
}
void draw(int frame, int h) {
  CGContextSaveGState(ctx);
  CGContextTranslateCTM(ctx, 0, h);
  CGContextScaleCTM(ctx, 1, -1);
  CGContextSetLineCap(ctx, kCGLineCapRound);
  CGContextSetLineJoin(ctx, kCGLineJoinRound);
  rect({0, 0, 1200, 630, 0}, cream);
  auto &scene = samples[frame];
  for (int i = 0; i < 6; i++)
    actor(scene[i + 1], i);
  actor(scene[0], -1);
  CGContextRestoreGState(ctx);
}
void movie(NSURL *url) {
  int w = 1200, h = 630;
  NSError *err = nil;
  AVAssetWriter *wr = [[AVAssetWriter alloc] initWithURL:url
                                                fileType:AVFileTypeMPEG4
                                                   error:&err];
  if (!wr) {
    NSLog(@"%@", err);
    exit(2);
  }
  wr.shouldOptimizeForNetworkUse = YES;
  NSDictionary *opts = @{
    AVVideoCodecKey : AVVideoCodecTypeH264,
    AVVideoWidthKey : @(w),
    AVVideoHeightKey : @(h),
    AVVideoCompressionPropertiesKey : @{
      AVVideoAverageBitRateKey : @(4000000),
      AVVideoExpectedSourceFrameRateKey : @60,
      AVVideoMaxKeyFrameIntervalKey : @120,
      AVVideoProfileLevelKey : AVVideoProfileLevelH264HighAutoLevel
    }
  };
  AVAssetWriterInput *input =
      [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo
                                         outputSettings:opts];
  NSDictionary *attrs = @{
    (id)kCVPixelBufferPixelFormatTypeKey : @(kCVPixelFormatType_32BGRA),
    (id)kCVPixelBufferWidthKey : @(w),
    (id)kCVPixelBufferHeightKey : @(h)
  };
  auto buffers = [AVAssetWriterInputPixelBufferAdaptor
      assetWriterInputPixelBufferAdaptorWithAssetWriterInput:input
                                 sourcePixelBufferAttributes:attrs];
  [wr addInput:input];
  if (![wr startWriting]) {
    NSLog(@"%@", wr.error);
    exit(2);
  }
  [wr startSessionAtSourceTime:kCMTimeZero];
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  __block int frame = 0;
  [input
      requestMediaDataWhenReadyOnQueue:dispatch_queue_create(
                                           "frames", DISPATCH_QUEUE_SERIAL)
                            usingBlock:^{
                              while (input.readyForMoreMediaData && frame < 273)
                                @autoreleasepool {
                                  CVPixelBufferRef buf = NULL;
                                  if (CVPixelBufferPoolCreatePixelBuffer(
                                          NULL, buffers.pixelBufferPool,
                                          &buf) != 0)
                                    exit(3);
                                  CVPixelBufferLockBaseAddress(buf, 0);
                                  ctx = CGBitmapContextCreate(
                                      CVPixelBufferGetBaseAddress(buf), w, h, 8,
                                      CVPixelBufferGetBytesPerRow(buf), space,
                                      kCGBitmapByteOrder32Little |
                                          kCGImageAlphaPremultipliedFirst);
                                  timeS = frame / 60.;
                                  draw(frame, h);
                                  CGContextRelease(ctx);
                                  CVPixelBufferUnlockBaseAddress(buf, 0);
                                  if (![buffers appendPixelBuffer:buf
                                             withPresentationTime:CMTimeMake(
                                                                      frame,
                                                                      60)]) {
                                    NSLog(@"%@", wr.error);
                                    exit(4);
                                  }
                                  CVPixelBufferRelease(buf);
                                  frame++;
                                }
                              if (frame == 273) {
                                frame++;
                                [input markAsFinished];
                                [wr endSessionAtSourceTime:CMTimeMake(273, 60)];
                                [wr finishWritingWithCompletionHandler:^{
                                  dispatch_semaphore_signal(done);
                                }];
                              }
                            }];
  if (dispatch_semaphore_wait(
          done, dispatch_time(DISPATCH_TIME_NOW, 30 * NSEC_PER_SEC)) ||
      wr.status != AVAssetWriterStatusCompleted) {
    NSLog(@"%@", wr.error);
    exit(5);
  }
}
int main(int argc, char **argv) {
  @autoreleasepool {
    if (argc != 4)
      return 1;
    ifstream timeline(argv[1], ios::binary);
    if (!timeline.read((char *)samples, sizeof(samples)))
      return 2;
    auto provider = CGDataProviderCreateWithFilename(argv[2]);
    if (!provider)
      return 3;
    candy = CGImageCreateWithPNGDataProvider(provider, nullptr, true,
                                             kCGRenderingIntentDefault);
    CGDataProviderRelease(provider);
    if (!candy)
      return 4;
    still = prepareStill(candy);
    if (!still)
      return 5;
    movie([NSURL fileURLWithPath:@(argv[3])]);
    CGImageRelease(still);
    CGImageRelease(candy);
    CGColorSpaceRelease(space);
    return 0;
  }
}
