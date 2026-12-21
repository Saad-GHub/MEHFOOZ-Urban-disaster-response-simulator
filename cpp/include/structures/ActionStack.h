// Undo and redo history.
#pragma once
#include <string>
#include "Incident.h"
#include "Stack.h"
using namespace std;

// Copy of one incident before a change.
struct Snapshot {
    bool exists = false;
    Incident incident;
    int listPosition = -1;
    int queuePosition = -1;   // -1 = was not in the response queue
};

struct Action {
    string description;
    int roadId = -1;          // used by road actions
    Snapshot before;          // used by incident actions
    Snapshot after;
};

class ActionStack : public Stack<Action> {
public:
    static const int LIMIT = 20;

    // Drops the oldest action when the limit is crossed.
    void pushLimited(const Action& action) {
        push(action);
        if (count <= LIMIT) return;

        StackNode<Action>* temp = top;
        while (temp->next->next != nullptr) temp = temp->next;
        delete temp->next;
        temp->next = nullptr;
        count--;
    }
};
