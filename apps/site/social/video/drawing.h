// Taffine OG video. Build on macOS using render.sh.
#import <AVFoundation/AVFoundation.h>
#import <AppKit/AppKit.h>
#include <algorithm>
#include <cmath>
#include <fstream>
#include <map>
#include <string>
#include <vector>
using namespace std;
using S = string;
using C = const char *;
C ink = "#191711", cream = "#fff4eb", gold = "#ffcd24", pink = "#f8bde1",
  coral = "#ff7156", blue = "#2441e8", white = "#ffffff";
CGContextRef ctx;
CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
void paint(CGPathRef path, C c, double stroke = 0, double opacity = 1) {
  if (opacity <= 0)
    return;
  int rgb = (int)strtol(c + 1, nullptr, 16);
  double r = (rgb >> 16) / 255., g = (rgb >> 8 & 255) / 255.,
         b = (rgb & 255) / 255.;
  CGContextAddPath(ctx, path);
  if (stroke) {
    CGContextSetRGBStrokeColor(ctx, r, g, b, opacity);
    CGContextSetLineWidth(ctx, stroke);
    CGContextStrokePath(ctx);
  } else {
    CGContextSetRGBFillColor(ctx, r, g, b, opacity);
    CGContextEOFillPath(ctx);
  }
}
struct Box {
  double x, y, w, h, r;
  double X() const { return x + w / 2; }
  double Y() const { return y + h / 2; }
};
void rect(Box b, C c, double line = 0, double a = 1) {
  if (b.w <= 0 || b.h <= 0)
    return;
  double k = min(b.r, min(b.w, b.h) / 2);
  auto p =
      CGPathCreateWithRoundedRect(CGRectMake(b.x, b.y, b.w, b.h), k, k, NULL);
  paint(p, c, line, a);
  CGPathRelease(p);
}
void dot(double x, double y, double r, C c, double line = 0, double a = 1) {
  rect({x - r, y - r, 2 * r, 2 * r, r}, c, line, a);
}
void line(initializer_list<CGPoint> pts, C c, double weight, double a = 1) {
  auto p = CGPathCreateMutable();
  CGPathAddLines(p, NULL, pts.begin(), pts.size());
  paint(p, c, weight, a);
  CGPathRelease(p);
}
using Poly = vector<vector<CGPoint>>;
map<char, pair<int, Poly>> shapes = {
    {'T',
     {94,
      {{{0, 0},
        {94, 0},
        {94, 27},
        {63, 27},
        {63, 100},
        {31, 100},
        {31, 27},
        {0, 27}}}}},
    {'A',
     {108,
      {{{0, 100},
        {33, 0},
        {75, 0},
        {108, 100},
        {74, 100},
        {70, 84},
        {38, 84},
        {34, 100}},
       {{44, 61}, {64, 61}, {54, 22}}}}},
    {'F',
     {78,
      {{{0, 100},
        {0, 0},
        {78, 0},
        {78, 25},
        {32, 25},
        {32, 41},
        {73, 41},
        {73, 66},
        {32, 66},
        {32, 100}}}}},
    {'I', {32, {{{0, 0}, {32, 0}, {32, 100}, {0, 100}}}}},
    {'N',
     {95,
      {{{0, 100},
        {0, 0},
        {32, 0},
        {65, 50},
        {65, 0},
        {95, 0},
        {95, 100},
        {64, 100},
        {30, 49},
        {30, 100}}}}},
    {'E',
     {81,
      {{{0, 0},
        {80, 0},
        {80, 24},
        {31, 24},
        {31, 38},
        {76, 38},
        {76, 61},
        {31, 61},
        {31, 76},
        {81, 76},
        {81, 100},
        {0, 100}}}}}};
void word(S s, Box b, C c = ink, double pad = 20) {
  double width = -5;
  for (char ch : s)
    width += shapes[ch].first + 5;
  double sx = (b.w - 2 * pad) / width, sy = (b.h - 2 * pad) / 100;
  auto t = CGAffineTransformMake(sx, 0, 0, sy, b.x + pad, b.y + pad);
  for (char ch : s) {
    auto p = CGPathCreateMutable();
    for (auto &v : shapes[ch].second) {
      CGPathAddLines(p, &t, v.data(), v.size());
      CGPathCloseSubpath(p);
    }
    paint(p, c);
    CGPathRelease(p);
    t.tx += (shapes[ch].first + 5) * sx;
  }
}
double timeS = 0;
void tick(double x, double y, double size, C c, double op) {
  line({{x - .43 * size, y},
        {x - .13 * size, y + .29 * size},
        {x + .43 * size, y - .32 * size}},
       c, size * .15, op);
}
CGImageRef candy;
Box center(double x, double y, double w, double h, double r) {
  return {x - w / 2, y - h / 2, w, h, r};
}
struct Form {
  double w, h, r;
};
enum Kind { Swatches, Dial, Wave, Fader, Switch, Shapes, Matrix, Check, Seed };
Form forms[] = {{628, 160, 80}, {376, 376, 188}, {612, 224, 64},
                {160, 539, 80}, {289, 160, 80},  {496, 168, 84},
                {340, 526, 63}, {160, 160, 80},  {160, 160, 80}};
C colors[] = {blue, pink, coral, gold, cream, blue};
void spoke(double x, double y, double th, double low, double high, C color,
           double weight) {
  line({{x + cos(th) * low, y + sin(th) * low},
        {x + cos(th) * high, y + sin(th) * high}},
       color, weight);
}
void face(Kind k, double t, int i) {
  double z = sin(2 * M_PI * t / 1.8 + i * .57), m = (1 + z) / 2;
  switch (k) {
  case Seed:
    dot(80, 80, 38, colors[i % 6]);
    break;
  case Swatches:
  case Check: {
    int n = k == Swatches ? 5 : 1;
    for (int j = 0; j < n; j++)
      dot(80 + 117 * j, 80, 50, colors[j]);
    tick(80, 80, 52, white, 1);
  } break;
  case Dial: {
    int s = round(11 + 8 * m);
    for (int j = 0; j < 25; j++)
      spoke(188, 188, (135 + 11.25 * j) * M_PI / 180, 136, j % 4 ? 149 : 159,
            j <= s ? gold : cream, 6.8);
    dot(188, 188, 116, coral);
    spoke(188, 188, (135 + (11 + 8 * m) * 11.25) * M_PI / 180, 46, 91, ink, 13);
    dot(188, 334, 9, gold);
  } break;
  case Wave: {
    double env[] = {18, 36,  61,  32, 76, 112, 139, 96, 54, 32,
                    68, 104, 79,  48, 21, 36,  77,  0,  25, 53,
                    94, 134, 105, 65, 42, 87,  64,  34, 22};
    for (int j = 0; j < 29; j++) {
      double h = env[j] * (.83 + .25 * sin(9 * t + j * .46));
      if (h > 0)
        rect(center(300.3 + (j - 14) * 18.2, 112, 11.4, h, 5.7), j < 8 ? coral
                                                                 : j < 17
                                                                     ? gold
                                                                     : pink);
    }
    double x = 360.6 + 75 * z;
    line({{x, 36}, {x, 188}}, cream, 6.4);
    dot(x, 36, 9.5, cream);
  } break;
  case Fader: {
    double y = 224 + 113 * m;
    for (int j = 0; j < 9; j++) {
      double r = j % 3 ? 15 : 29, b = 53 + j * 23;
      if (b < y - 63)
        line({{80 - r, b}, {80 + r, b}}, cream, 6.4);
    }
    rect({34, y, 92, 505 - y, 46}, blue);
    dot(80, y, 55, cream);
    line({{58, y}, {102, y}}, ink, 10.5);
  } break;
  case Switch: {
    dot(81, 80, 17, gold);
    for (int j = 0; j < 8; j++)
      spoke(81, 80, j * M_PI / 4 + t * .95, 26, 38, gold, 7.6);
    dot(209, 80, 54, cream);
  } break;
  case Shapes: {
    dot(94, 84, 28, cream);
    rect({163.5, 25, 169, 118, 59}, pink);
    auto p = CGPathCreateMutable();
    CGPoint v[] = {{248, 48}, {283.5, 109.5}, {212.5, 109.5}};
    CGPathAddLines(p, NULL, v, 3);
    CGPathCloseSubpath(p);
    paint(p, ink);
    CGPathRelease(p);
    rect({375, 57, 54, 54, 8.4}, cream);
  } break;
  case Matrix: {
    line({{170, 449}, {263, 449}}, gold, 66);
    line({{77, 77}, {170, 77}}, pink, 66);
    line({{263, 77}, {263, 263}}, blue, 66);
    line({{77, 263}, {77, 356}}, coral, 66);
    dot(170, 170, 33, gold);
    dot(170, 356, 33, pink);
    for (auto p : vector<CGPoint>{
             {77, 170}, {170, 263}, {263, 263}, {263, 356}, {77, 449}})
      dot(p.x, p.y, 11, cream);
  } break;
  }
}
