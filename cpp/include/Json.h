// Helpers that write JSON text.
#pragma once
#include <cmath>
#include <string>
#include <vector>
using namespace std;

inline string quote(const string& text) {
    string output = "\"";
    for (char c : text) {
        if (c == '"' || c == '\\') output += '\\';
        if ((unsigned char)c < 32) c = ' ';
        output += c;
    }
    return output + "\"";
}

inline string boolean(bool value) { return value ? "true" : "false"; }

// 12.345 with 1 place becomes "12.3"
inline string decimal(double value, int places = 1) {
    long long scale = 1;
    for (int i = 0; i < places; i++) scale *= 10;
    long long number = round(fabs(value) * scale);

    string digits = to_string(number % scale);
    while ((int)digits.size() < places) digits = "0" + digits;
    string sign = value < 0 && number > 0 ? "-" : "";
    return sign + to_string(number / scale) + "." + digits;
}

// [a,b,c]
inline string jsonArray(const vector<string>& values) {
    string output = "[";
    for (int i = 0; i < (int)values.size(); i++) {
        if (i > 0) output += ",";
        output += values[i];
    }
    return output + "]";
}

inline string jsonArray(const vector<int>& values) {
    vector<string> texts;
    for (int value : values) texts.push_back(to_string(value));
    return jsonArray(texts);
}
