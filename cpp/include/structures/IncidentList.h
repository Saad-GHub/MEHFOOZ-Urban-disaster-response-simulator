// Singly linked list that stores every incident.
#pragma once
#include <string>
#include "Incident.h"
using namespace std;

struct IncidentNode {
    Incident data;
    IncidentNode* next;
    IncidentNode(const Incident& incident) : data(incident), next(nullptr) {}
};

class IncidentList {
    IncidentNode* head;
    int count;

    // Merge sort helpers
    static bool comesBefore(const Incident& a, const Incident& b, const string& key) {
        if (key == "urgency" && a.urgency != b.urgency) return a.urgency > b.urgency;
        if (key == "type" && a.type != b.type) return a.type < b.type;
        return a.id < b.id;
    }

    static IncidentNode* merge(IncidentNode* a, IncidentNode* b, const string& key) {
        if (a == nullptr) return b;
        if (b == nullptr) return a;
        if (comesBefore(b->data, a->data, key)) {
            b->next = merge(a, b->next, key);
            return b;
        }
        a->next = merge(a->next, b, key);
        return a;
    }

    static IncidentNode* mergeSort(IncidentNode* start, const string& key) {
        if (start == nullptr || start->next == nullptr) return start;

        // fast moves two steps, so slow stops in the middle
        IncidentNode* slow = start;
        IncidentNode* fast = start->next;
        while (fast != nullptr && fast->next != nullptr) {
            slow = slow->next;
            fast = fast->next->next;
        }
        IncidentNode* second = slow->next;
        slow->next = nullptr;

        return merge(mergeSort(start, key), mergeSort(second, key), key);
    }

public:
    IncidentList() : head(nullptr), count(0) {}
    ~IncidentList() { clear(); }
    IncidentList(const IncidentList&) = delete;
    IncidentList& operator=(const IncidentList&) = delete;

    IncidentNode* getHead() const { return head; }
    int size() const { return count; }
    bool isEmpty() const { return head == nullptr; }

    // Insert at a position (0 = front). Returns the new node. O(n)
    IncidentNode* insertAt(int position, const Incident& incident) {
        IncidentNode* node = new IncidentNode(incident);
        count++;
        if (position <= 0 || head == nullptr) {
            node->next = head;
            head = node;
            return node;
        }
        IncidentNode* temp = head;
        for (int i = 0; i < position - 1 && temp->next != nullptr; i++)
            temp = temp->next;
        node->next = temp->next;
        temp->next = node;
        return node;
    }

    IncidentNode* insertAtEnd(const Incident& incident) {
        return insertAt(count, incident);
    }

    // Linear search. Returns the position or -1. O(n)
    int positionOf(int id) const {
        int position = 0;
        for (IncidentNode* temp = head; temp != nullptr; temp = temp->next) {
            if (temp->data.id == id) return position;
            position++;
        }
        return -1;
    }

    bool remove(int id) {
        IncidentNode* previous = nullptr;
        IncidentNode* temp = head;
        while (temp != nullptr && temp->data.id != id) {
            previous = temp;
            temp = temp->next;
        }
        if (temp == nullptr) return false;

        if (previous == nullptr) head = temp->next;
        else previous->next = temp->next;
        delete temp;
        count--;
        return true;
    }

    // Merge sort. Only links change, so the AVL tree's pointers stay valid.
    void sort(const string& key) { head = mergeSort(head, key); }

    void clear() {
        while (head != nullptr) {
            IncidentNode* next = head->next;
            delete head;
            head = next;
        }
        count = 0;
    }
};
