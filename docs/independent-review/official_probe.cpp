// Feeds TLE pairs to the unmodified SGP4.cpp from CelesTrak's AIAA-2006-6753.zip.
// stdin: name|line1|line2|stop minutes|step minutes
#include "SGP4.h"
#include <cstring>
#include <iostream>
#include <string>
int main() {
  std::string row;
  while (std::getline(std::cin, row)) {
    std::string f[5];
    size_t p = 0;
    for (int i = 0; i < 5; i++) { size_t q = row.find('|', p); f[i] = row.substr(p, q - p); p = q + 1; }
    char a[130] = {0}, b[130] = {0};
    std::strncpy(a, f[1].c_str(), 129);
    std::strncpy(b, f[2].c_str(), 129);
    double t0, t1, dt, r[3] = {0}, v[3] = {0};
    elsetrec s = {};
    SGP4Funcs::twoline2rv(a, b, 'c', 'e', 'a', wgs72, t0, t1, dt, s);
    int parsed = s.error;
    SGP4Funcs::sgp4(s, 0.0, r, v);
    printf("%-26s satnum=%s parse error=%d t=0 error=%d r=%.3f %.3f %.3f", f[0].c_str(), s.satnum, parsed, s.error, r[0], r[1], r[2]);
    double stop = std::stod(f[3]), step = std::stod(f[4]);
    for (double t = step; t <= stop && s.error == 0; t += step) {
      SGP4Funcs::sgp4(s, t, r, v);
      if (s.error) printf(" | first error=%d at t=%.0f min", s.error, t);
    }
    if (!s.error) printf(" | no error through %.0f min", stop);
    printf("\n");
  }
}
