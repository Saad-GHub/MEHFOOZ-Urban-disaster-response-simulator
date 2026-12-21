// Circular queue in a fixed array, used for emergency calls.
// At the end of the array the rear wraps back to slot 0.
#pragma once
#include <string>
using namespace std;

struct Call {
    int id = 0;
    string type;
    int location = 0;
    int urgency = 1;
    string details;
    string time;
};

class CallQueue {
public:
    static const int CAPACITY = 6;

private:
    Call slots[CAPACITY];
    int front;   // slot of the oldest call
    int rear;    // slot of the newest call
    int count;

public:
    CallQueue() : front(0), rear(CAPACITY - 1), count(0) {}

    bool isEmpty() const { return count == 0; }
    bool isFull() const { return count == CAPACITY; }
    int size() const { return count; }
    int frontSlot() const { return front; }
    int rearSlot() const { return rear; }
    const Call& slot(int index) const { return slots[index]; }

    bool isUsed(int index) const {
        int distance = (index - front + CAPACITY) % CAPACITY;
        return distance < count;
    }

    // O(1)
    bool enqueue(const Call& call) {
        if (isFull()) return false;
        rear = (rear + 1) % CAPACITY;
        slots[rear] = call;
        count++;
        return true;
    }

    // O(1). Call isEmpty() first.
    Call dequeue() {
        Call call = slots[front];
        front = (front + 1) % CAPACITY;
        count--;
        return call;
    }

    const Call& peek() const { return slots[front]; }

    void clear() {
        front = 0;
        rear = CAPACITY - 1;
        count = 0;
    }
};
