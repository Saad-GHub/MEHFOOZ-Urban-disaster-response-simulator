// Queue of incident IDs waiting for a team.
// Undo also needs to remove from the middle and insert at an old position.
#pragma once
#include "Queue.h"

class ResponseQueue : public Queue<int> {
public:
    int positionOf(int id) const {
        int position = 0;
        for (QueueNode<int>* temp = front; temp != nullptr; temp = temp->next) {
            if (temp->data == id) return position;
            position++;
        }
        return -1;
    }

    bool remove(int id) {
        QueueNode<int>* previous = nullptr;
        QueueNode<int>* temp = front;
        while (temp != nullptr && temp->data != id) {
            previous = temp;
            temp = temp->next;
        }
        if (temp == nullptr) return false;

        if (previous == nullptr) front = temp->next;
        else previous->next = temp->next;
        if (temp == rear) rear = previous;
        delete temp;
        count--;
        return true;
    }

    void insertAt(int position, int id) {
        if (position >= count) {
            enqueue(id);
            return;
        }
        QueueNode<int>* node = new QueueNode<int>(id);
        if (position <= 0) {
            node->next = front;
            front = node;
        } else {
            QueueNode<int>* temp = front;
            for (int i = 0; i < position - 1; i++) temp = temp->next;
            node->next = temp->next;
            temp->next = node;
        }
        count++;
    }
};
