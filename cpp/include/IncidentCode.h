// Report numbers such as F1, F2 or LS1: letters for the type, then a count.
// Inside the engine a code is one whole number, so the AVL tree can compare it:
// F2 is type 4, report 2 -> 400002
#pragma once
#include <string>
using namespace std;

const int TYPE_COUNT = 11;
const int CODE_GAP = 100000;   // room for the reports of one type
const string TYPE_NAMES[TYPE_COUNT] = {
    "Crowd Panic", "Disease Outbreak", "Electrical Fire", "Earthquake", "Building Fire", "Flood",
    "Gas Leak", "Landslide", "Mass Injury", "Missing Person", "Road Accident"};
const string TYPE_CODES[TYPE_COUNT] = {"CP", "DO", "EF", "EQ", "F", "FL", "GL", "LS", "MI", "MP", "RA"};

// ("Building Fire", 2) -> 400002. Returns -1 for an unknown type.
inline int makeId(const string& type, int number) {
    for (int i = 0; i < TYPE_COUNT; i++)
        if (TYPE_NAMES[i] == type) return i * CODE_GAP + number;
    return -1;
}

// 400002 -> "F2"
inline string codeOf(int id) {
    if (id <= 0 || id >= TYPE_COUNT * CODE_GAP) return "?";
    return TYPE_CODES[id / CODE_GAP] + to_string(id % CODE_GAP);
}

// "f2" -> 400002. Returns -1 if the text is not a report number.
inline int idFromCode(const string& text) {
    string letters;
    int i = 0, number = 0;
    for (; i < (int)text.size(); i++) {
        char c = text[i];
        if (c >= 'a' && c <= 'z') c = c - 'a' + 'A';
        if (c < 'A' || c > 'Z') break;
        letters += c;
    }
    if (text.size() - i > 5) return -1;
    for (; i < (int)text.size(); i++) {
        if (text[i] < '0' || text[i] > '9') return -1;
        number = number * 10 + (text[i] - '0');
    }
    if (number == 0) return -1;
    for (int type = 0; type < TYPE_COUNT; type++)
        if (TYPE_CODES[type] == letters) return type * CODE_GAP + number;
    return -1;
}
