// Weighted undirected graph (adjacency list).
// Places are vertices and roads are edges. Searches skip blocked roads.
#pragma once
#include <string>
#include <vector>
#include "HashTable.h"
using namespace std;

enum LocationKind { AREA, SAFE_ZONE, FIRE_STATION, HOSPITAL, POLICE };

// Adjacency list node.
struct EdgeNode {
    int to;
    int roadId;
    EdgeNode* next;
};

struct Location {
    string name;
    LocationKind kind;
    double lat, lng;      // position on the real map
    EdgeNode* edges;      // head of the adjacency list
};

struct Road {
    int from, to;
    double km;
    bool blocked;
};

struct Route {
    bool found = false;
    vector<int> path;     // locations from start to finish
    vector<int> visited;  // order in which the search visited locations
    double km = 0;
};

// One step of a search, for the visualizer.
struct TraceStep {
    int visit;                  // place taken out in this step
    vector<int> frontier;       // places still waiting
    vector<double> distance;    // -1 = not reached yet
};

// Minimum spanning tree (or forest).
struct TreeResult {
    vector<int> roads;          // in the order they were picked
    double km = 0;
    int checks = 0;             // edges the algorithm looked at
};

// Floyd-Warshall result.
struct AllPairs {
    vector<vector<double>> distance;   // -1 = no route
    vector<vector<int>> next;          // next place on the route, -1 = none
};

struct RepairPlan {
    vector<int> roads;    // blocked roads to open, cheapest plan first
    double km = 0;        // total length of road to repair
    int partsBefore = 0;  // separate pieces the city is broken into now
    vector<int> group;    // group[v] = leader of the piece that place v is in now
};

class CityGraph {
    vector<Location> locations;
    vector<Road> roads;
    HashTable placeIndex;   // place name -> vertex number
    int basePlaces = 0;     // places added by the editor come after these
    int baseRoads = 0;

    void addLocation(const string& name, LocationKind kind, double lat, double lng);
    void addRoad(int from, int to, double km);
    void buildCity();

    Route makeRoute(int start, int goal, const vector<int>& parent,
                    const vector<int>& visited) const;
    void explorePaths(int current, int roadsLeft, vector<bool>& onPath,
                      Route& route, vector<Route>& found) const;

public:
    CityGraph();
    ~CityGraph();
    CityGraph(const CityGraph&) = delete;
    CityGraph& operator=(const CityGraph&) = delete;

    const vector<Location>& getLocations() const { return locations; }
    const vector<Road>& getRoads() const { return roads; }
    bool hasLocation(int id) const { return id >= 0 && id < (int)locations.size(); }
    bool hasRoad(int id) const { return id >= 0 && id < (int)roads.size(); }

    void toggleRoad(int id) { roads[id].blocked = !roads[id].blocked; }
    void openAllRoads();

    // isGoal[v] tells whether the search may stop at location v.
    vector<bool> locationsOfKind(LocationKind kind) const;
    Route bfs(int start, const vector<bool>& isGoal) const;        // fewest roads
    Route dfs(int start, const vector<bool>& isGoal) const;        // any route, goes deep first
    Route dijkstra(int start, const vector<bool>& isGoal) const;   // shortest distance

    // Every route to a safe zone that uses at most maxRoads roads, shortest first.
    vector<Route> allPaths(int start, int maxRoads) const;

    // Locations that cannot reach any safe zone right now.
    vector<int> cutOffLocations() const;

    // Cheapest blocked roads to open so the city is connected again (Kruskal).
    RepairPlan repairPlan() const;

    // Graph editor
    int addPlace(const string& name, LocationKind kind, double lat, double lng);   // -1 if the name is taken
    int linkPlaces(int from, int to);    // new road, length from the map; -1 if not allowed
    void resetToBase();                  // removes everything the editor added
    int getBasePlaces() const { return basePlaces; }

    // Defined in Analysis.cpp
    vector<double> distancesFrom(int start) const;             // Dijkstra to every place, -1 = unreachable
    vector<TraceStep> trace(const string& algorithm, int start) const;
    TreeResult prim() const;
    TreeResult kruskal() const;
    AllPairs floydWarshall() const;
    vector<int> hopsFrom(const vector<int>& sources, int maxHops) const;   // multi-source BFS layers

    // Finds a place by name, or -1.
    int findPlace(const string& name, int* steps = nullptr) const { return placeIndex.find(name, steps); }
    const HashTable& getPlaceIndex() const { return placeIndex; }
};
