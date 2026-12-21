// Runs text commands and answers in JSON.
// Example: ADD|105|Flood|13|4|Water is rising|14:20
#pragma once
#include <string>
#include "Simulator.h"
#include "Timeline.h"
using namespace std;

class CommandRunner {
    Simulator simulator;
    Timeline timeline;   // every change, for the replay
    string stateJson() const;
    string operationsJson() const;

public:
    string run(const string& line);
};
