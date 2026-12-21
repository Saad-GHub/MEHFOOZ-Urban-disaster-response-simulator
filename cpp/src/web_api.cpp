// Functions that JavaScript calls through WebAssembly.
#include <string>
#include "CommandRunner.h"
using namespace std;

static CommandRunner runner;
static string input;
static string output;

extern "C" {

// JavaScript copies the command text into this buffer.
__attribute__((export_name("getInputBuffer"))) char* getInputBuffer(int length) {
    input.assign(length, ' ');
    return &input[0];
}

__attribute__((export_name("runCommand"))) const char* runCommand() {
    output = runner.run(input);
    return output.c_str();
}

}
