// Station supplies. Stock is saved in a hash table with keys like "3:Fuel (L)".
#pragma once
#include <string>
#include "CityGraph.h"
#include "HashTable.h"
using namespace std;

static const int ITEM_COUNT = 4;
static const string ITEM_NAMES[ITEM_COUNT] = {"Medical kits", "Water (L)", "Food packs", "Fuel (L)"};

// Supplies one team uses for one incident.
inline int usePerIncident(LocationKind station, int item) {
    //                          kits  water  food  fuel
    static const int fire[]     = {2, 1500, 0, 30};
    static const int hospital[] = {10, 100, 0, 15};
    static const int police[]   = {1, 200, 40, 20};
    if (station == FIRE_STATION) return fire[item];
    if (station == HOSPITAL) return hospital[item];
    if (station == POLICE) return police[item];
    return 0;
}

// Stock a station starts with.
inline int startingStock(LocationKind station, int item) {
    static const int fire[]     = {20, 9000, 100, 200};
    static const int hospital[] = {80, 2000, 150, 120};
    static const int police[]   = {20, 2000, 300, 150};
    if (station == FIRE_STATION) return fire[item];
    if (station == HOSPITAL) return hospital[item];
    if (station == POLICE) return police[item];
    return 0;
}

inline string stockKey(int station, int item) { return to_string(station) + ":" + ITEM_NAMES[item]; }

struct LowStockNode {
    int station;
    int item;
    int percent;          // stock left, out of 100
    LowStockNode* next;
};

// Sorted linked list of low supplies, emptiest first.
class LowStockList {
    LowStockNode* head;

public:
    LowStockList() : head(nullptr) {}
    ~LowStockList() {
        while (head != nullptr) {
            LowStockNode* next = head->next;
            delete head;
            head = next;
        }
    }
    LowStockList(const LowStockList&) = delete;
    LowStockList& operator=(const LowStockList&) = delete;

    LowStockNode* getHead() const { return head; }

    // O(n)
    void insertSorted(int station, int item, int percent) {
        LowStockNode* node = new LowStockNode{station, item, percent, nullptr};
        if (head == nullptr || percent < head->percent) {
            node->next = head;
            head = node;
            return;
        }
        LowStockNode* temp = head;
        while (temp->next != nullptr && temp->next->percent <= percent) temp = temp->next;
        node->next = temp->next;
        temp->next = node;
    }
};
