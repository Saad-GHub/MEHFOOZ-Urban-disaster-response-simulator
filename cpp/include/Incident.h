// One disaster report.
#pragma once
#include <string>
using namespace std;

enum Status { REPORTED, WAITING, DISPATCHED, RESOLVED };

struct Incident {
    int id = 0;           // report number, see IncidentCode.h
    string type;          // a leaf of the DisasterTree, e.g. "Building Fire"
    int location = 0;     // vertex number in the CityGraph
    int urgency = 1;      // 1 (low) to 5 (critical)
    string details;
    string time;

    Status status = REPORTED;
    int ticket = 0;       // order in which help was requested (0 = never)
    int station = -1;     // station that sent a team (-1 = none)
};

inline string statusName(Status status) {
    switch (status) {
        case REPORTED:   return "Reported";
        case WAITING:    return "Waiting";
        case DISPATCHED: return "Dispatched";
        default:         return "Resolved";
    }
}

inline string urgencyName(int urgency) {
    const string names[] = {"Low", "Moderate", "High", "Severe", "Critical"};
    return names[urgency - 1];
}
