// Doubly linked list of every change, so the replay can go back and forward.
#pragma once
#include <string>
#include <vector>
using namespace std;

struct TimelineNode {
    int step;
    string command;         // command line to run again
    string description;
    TimelineNode* prev;
    TimelineNode* next;
};

class Timeline {
    TimelineNode* head;
    TimelineNode* tail;
    TimelineNode* cursor;   // event shown by the replay
    int count;

public:
    Timeline() : head(nullptr), tail(nullptr), cursor(nullptr), count(0) {}
    ~Timeline() { clear(); }
    Timeline(const Timeline&) = delete;
    Timeline& operator=(const Timeline&) = delete;

    int size() const { return count; }
    TimelineNode* getHead() const { return head; }
    int cursorStep() const { return cursor == nullptr ? -1 : cursor->step; }

    // Adds at the end and moves the cursor there. O(1)
    void append(const string& command, const string& description) {
        TimelineNode* node = new TimelineNode{count, command, description, tail, nullptr};
        if (tail == nullptr) head = node;
        else tail->next = node;
        tail = node;
        cursor = node;
        count++;
    }

    void moveFirst() { cursor = head; }
    void moveLast() { cursor = tail; }
    void movePrev() { if (cursor != nullptr && cursor->prev != nullptr) cursor = cursor->prev; }
    void moveNext() { if (cursor != nullptr && cursor->next != nullptr) cursor = cursor->next; }

    // Running these commands rebuilds the city at the cursor.
    vector<string> commandsToCursor() const {
        vector<string> commands;
        for (TimelineNode* node = head; node != nullptr; node = node->next) {
            commands.push_back(node->command);
            if (node == cursor) break;
        }
        return commands;
    }

    void clear() {
        while (head != nullptr) {
            TimelineNode* next = head->next;
            delete head;
            head = next;
        }
        tail = cursor = nullptr;
        count = 0;
    }
};
