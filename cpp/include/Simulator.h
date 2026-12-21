// Connects all data structures into one disaster response system.
#pragma once
#include <string>
#include <vector>
#include "ActionStack.h"
#include "AVLTree.h"
#include "CallQueue.h"
#include "Inventory.h"
#include "CityGraph.h"
#include "DisasterTree.h"
#include "IncidentCode.h"
#include "IncidentList.h"
#include "PriorityQueue.h"
#include "ResponseQueue.h"
using namespace std;

struct Result {
    bool ok;
    string message;
    Route route;   // used by dispatch
    int id;        // the new report, used by addIncident

    Result(bool ok, const string& message, const Route& route = Route(), int id = 0)
        : ok(ok), message(message), route(route), id(id) {}
};

struct Evacuation {
    vector<int> shelters;   // safe zones used, nearest first
    vector<int> people;     // people sent to each one
    vector<double> km;
    int left = 0;           // people with no shelter space
};

struct Tour {
    vector<int> incidents;  // visiting order
    vector<int> path;       // every place driven through
    double km = 0;
    vector<int> unreachable;
};

struct SearchReport {
    IncidentNode* node;
    int listSteps;          // nodes checked by linear search
    vector<int> treePath;   // IDs checked by the AVL tree
};

class Simulator {
    IncidentList incidents;    // every record
    AVLTree index;             // ID -> list node
    ResponseQueue waiting;     // requests, oldest first
    PriorityQueue triage;      // the same requests, most urgent first
    ActionStack undoStack;
    ActionStack redoStack;
    CityGraph city;
    DisasterTree disasters;
    int nextTicket;

    vector<int> people;
    vector<int> sheltered;
    vector<int> capacity;
    HashTable stock;           // "station:item" -> stock before use
    CallQueue calls;
    int nextCaller;

    void resetOperations();
    void fitNewPlaces();       // sets up places added by the editor

    Snapshot takeSnapshot(int id) const;
    void applySnapshot(int id, const Snapshot& snapshot);
    void changeRecord(const Snapshot& from, const Snapshot& to);
    void saveAction(const string& description, const Snapshot& before, const Snapshot& after);
    string checkDetails(const Incident& incident) const;
    void block(int from, int to);
    void addSample(const string& type, int location, int urgency,
                   const string& details, const string& time, bool requestHelp);

public:
    static const int TEAMS_PER_STATION = 2;

    Simulator() : nextTicket(1), nextCaller(1) { resetOperations(); }

    // Incidents (linked list + AVL tree)
    Result addIncident(Incident incident);   // chooses the report number
    int nextId(const string& type) const;
    Result updateIncident(const Incident& changed);
    Result deleteIncident(int id);
    void sortIncidents(const string& key) { incidents.sort(key); }
    SearchReport search(int id) const;

    // Response (queue + priority queue)
    Result requestResponse(int id);
    Result dispatchNext(bool urgentFirst);
    Result resolveIncident(int id);
    int freeTeams(int station) const;

    // City (graph)
    Result toggleRoad(int roadId);

    // Spreading (one BFS layer per step)
    static bool spreads(const string& type);
    vector<int> spreadSources() const;
    Result spreadStep(const string& time);

    // Evacuation (Dijkstra + min heap, greedy)
    Result evacuate(int place, Evacuation* report = nullptr);
    int peopleAt(int place) const { return people[place]; }
    int shelteredAt(int place) const { return sheltered[place]; }
    int capacityOf(int place) const { return capacity[place]; }

    // Supplies (hash table + sorted linked list)
    int baseStock(int station, int item) const;
    int usedStock(int station, int item) const;
    int stockLeft(int station, int item) const;
    Result restock(int station, int item, int amount);
    void lowStock(LowStockList& list, int belowPercent) const;

    // Emergency calls (circular queue)
    Result receiveCall(Call call);
    Result answerCall(bool accept, const string& time);
    const CallQueue& getCalls() const { return calls; }

    // Graph editor
    Result addPlace(const string& name, LocationKind kind, double lat, double lng);
    Result linkPlaces(int from, int to);

    // Vehicle tour (greedy nearest neighbour)
    Tour planTour(int station) const;

    // History (stacks)
    Result undo();
    Result redo();

    void clearAll();
    Result loadScenario(const string& name);

    const IncidentList& getIncidents() const { return incidents; }
    const AVLTree& getIndex() const { return index; }
    const ResponseQueue& getWaiting() const { return waiting; }
    const PriorityQueue& getTriage() const { return triage; }
    const ActionStack& getUndoStack() const { return undoStack; }
    const ActionStack& getRedoStack() const { return redoStack; }
    const CityGraph& getCity() const { return city; }
    const DisasterTree& getDisasters() const { return disasters; }
};
