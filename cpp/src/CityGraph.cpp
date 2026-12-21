// The sample city and its search algorithms.
#include <cmath>
#include <string>
#include <vector>
#include "CityGraph.h"
#include "PriorityQueue.h"
#include "Queue.h"
#include "Stack.h"
#include "UnionFind.h"
using namespace std;

CityGraph::CityGraph() {
    buildCity();
    basePlaces = locations.size();
    baseRoads = roads.size();
}

CityGraph::~CityGraph() {
    for (Location& location : locations) {
        while (location.edges != nullptr) {
            EdgeNode* next = location.edges->next;
            delete location.edges;
            location.edges = next;
        }
    }
}

void CityGraph::addLocation(const string& name, LocationKind kind, double lat, double lng) {
    placeIndex.insert(name, locations.size());
    locations.push_back({name, kind, lat, lng, nullptr});
}

// Undirected graph, so the road goes into both adjacency lists.
void CityGraph::addRoad(int from, int to, double km) {
    int id = roads.size();
    roads.push_back({from, to, km, false});
    locations[from].edges = new EdgeNode{to, id, locations[from].edges};
    locations[to].edges = new EdgeNode{from, id, locations[to].edges};
}

// Real places in Islamabad. Their roles are made up for the simulation.
void CityGraph::buildCity() {
    addLocation("Faisal Mosque", AREA, 33.7295, 73.0390);             // 0
    addLocation("F-9 Park", SAFE_ZONE, 33.7016, 73.0221);             // 1
    addLocation("F-7 Markaz", AREA, 33.7210, 73.0560);                // 2
    addLocation("G-7 Fire Station", FIRE_STATION, 33.7075, 73.0705);  // 3
    addLocation("PIMS Hospital", HOSPITAL, 33.7040, 73.0535);         // 4
    addLocation("D-Chowk", AREA, 33.7294, 73.0930);                   // 5
    addLocation("G-11 Markaz", AREA, 33.6688, 72.9989);               // 6
    addLocation("H-11 Police Lines", POLICE, 33.6560, 73.0130);       // 7
    addLocation("NUST", AREA, 33.6425, 72.9930);                      // 8
    addLocation("I-10 Markaz", AREA, 33.6477, 73.0390);               // 9
    addLocation("Zero Point", AREA, 33.6935, 73.0655);                // 10
    addLocation("Aabpara", AREA, 33.7070, 73.0872);                   // 11
    addLocation("H-9 Ground", SAFE_ZONE, 33.6720, 73.0470);           // 12
    addLocation("Faizabad", AREA, 33.6625, 73.0854);                  // 13
    addLocation("NIH Hospital", HOSPITAL, 33.6854, 73.1419);          // 14
    addLocation("Rawal Chowk", AREA, 33.6790, 73.1130);               // 15
    addLocation("Lake View Park", SAFE_ZONE, 33.7164, 73.1292);       // 16
    addLocation("Bhara Kahu", AREA, 33.7370, 73.1750);                // 17
    addLocation("COMSATS", AREA, 33.6500, 73.1560);                   // 18
    addLocation("Khanna Pul", AREA, 33.6293, 73.1136);                // 19
    addLocation("Koral Police Station", POLICE, 33.6056, 73.1312);    // 20
    addLocation("PWD Colony", AREA, 33.5713, 73.1448);                // 21
    addLocation("Bani Gala", AREA, 33.7101, 73.1536);                 // 22
    addLocation("IST Campus", SAFE_ZONE, 33.5198, 73.1761);           // 23
    addLocation("Tarlai Fire Station", FIRE_STATION, 33.6330, 73.1480);// 24

    // Real driving distances in km, from scripts/fetch-roads.mjs
    addRoad(0, 2, 3.1);
    addRoad(0, 1, 6.5);
    addRoad(1, 4, 4.2);
    addRoad(1, 6, 5.4);
    addRoad(2, 4, 3.6);
    addRoad(2, 5, 4.5);
    addRoad(3, 4, 2.8);
    addRoad(3, 10, 2.6);
    addRoad(3, 11, 2.6);
    addRoad(4, 10, 2.2);
    addRoad(5, 11, 3.6);
    addRoad(5, 16, 7.2);
    addRoad(6, 7, 6.4);
    addRoad(6, 12, 8.0);
    addRoad(7, 8, 2.9);
    addRoad(7, 12, 5.3);
    addRoad(9, 12, 5.5);
    addRoad(9, 13, 6.2);
    addRoad(10, 12, 4.1);
    addRoad(10, 13, 4.7);
    addRoad(11, 15, 6.4);
    addRoad(13, 15, 4.3);
    addRoad(13, 19, 5.6);
    addRoad(14, 15, 3.9);
    addRoad(15, 16, 8.9);
    addRoad(16, 17, 5.2);
    addRoad(17, 22, 5.8);
    addRoad(14, 22, 4.8);
    addRoad(14, 18, 4.8);
    addRoad(18, 24, 4.9);
    addRoad(19, 24, 5.9);
    addRoad(19, 20, 3.4);
    addRoad(20, 24, 5.4);
    addRoad(20, 21, 7.2);
    addRoad(21, 23, 8.0);
}

void CityGraph::openAllRoads() {
    for (Road& road : roads) road.blocked = false;
}

vector<bool> CityGraph::locationsOfKind(LocationKind kind) const {
    vector<bool> result(locations.size(), false);
    for (int i = 0; i < (int)locations.size(); i++) result[i] = locations[i].kind == kind;
    return result;
}

// Follow the parents back from the goal. A stack turns the path around.
Route CityGraph::makeRoute(int start, int goal, const vector<int>& parent,
                           const vector<int>& visited) const {
    Route route;
    route.visited = visited;
    if (goal == -1) return route;

    route.found = true;
    Stack<int> backwards;
    for (int v = goal; v != start; v = parent[v]) {
        backwards.push(v);
        for (EdgeNode* edge = locations[v].edges; edge != nullptr; edge = edge->next)
            if (edge->to == parent[v]) route.km += roads[edge->roadId].km;
    }
    backwards.push(start);
    while (!backwards.isEmpty()) route.path.push_back(backwards.pop());
    return route;
}

// BFS: visits the city level by level. O(V + E)
Route CityGraph::bfs(int start, const vector<bool>& isGoal) const {
    vector<int> parent(locations.size(), -1), visitedOrder;
    vector<bool> seen(locations.size(), false);
    Queue<int> queue;

    queue.enqueue(start);
    seen[start] = true;
    while (!queue.isEmpty()) {
        int current = queue.dequeue();
        visitedOrder.push_back(current);
        if (isGoal[current]) return makeRoute(start, current, parent, visitedOrder);

        for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
            if (roads[edge->roadId].blocked || seen[edge->to]) continue;
            seen[edge->to] = true;
            parent[edge->to] = current;
            queue.enqueue(edge->to);
        }
    }
    return makeRoute(start, -1, parent, visitedOrder);
}

// DFS: goes as deep as it can first. O(V + E)
Route CityGraph::dfs(int start, const vector<bool>& isGoal) const {
    vector<int> parent(locations.size(), -1), visitedOrder;
    vector<bool> visited(locations.size(), false);
    Stack<int> stack;

    stack.push(start);
    while (!stack.isEmpty()) {
        int current = stack.pop();
        if (visited[current]) continue;
        visited[current] = true;
        visitedOrder.push_back(current);
        if (isGoal[current]) return makeRoute(start, current, parent, visitedOrder);

        for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
            if (roads[edge->roadId].blocked || visited[edge->to]) continue;
            parent[edge->to] = current;
            stack.push(edge->to);
        }
    }
    return makeRoute(start, -1, parent, visitedOrder);
}

// Dijkstra: always expands the closest place. O(E log E)
Route CityGraph::dijkstra(int start, const vector<bool>& isGoal) const {
    const double VERY_FAR = 1e9;
    vector<double> distance(locations.size(), VERY_FAR);
    vector<int> parent(locations.size(), -1), visitedOrder;
    vector<bool> done(locations.size(), false);
    PriorityQueue closest;
    int order = 0;

    distance[start] = 0;
    closest.insert(start, 0, order++);
    while (!closest.isEmpty()) {
        int current = closest.removeHighest().value;
        if (done[current]) continue;
        done[current] = true;
        visitedOrder.push_back(current);
        if (isGoal[current]) return makeRoute(start, current, parent, visitedOrder);

        for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
            if (roads[edge->roadId].blocked) continue;
            double newDistance = distance[current] + roads[edge->roadId].km;
            if (newDistance < distance[edge->to]) {
                distance[edge->to] = newDistance;
                parent[edge->to] = current;
                // Negative, so the max heap gives the nearest first
                closest.insert(edge->to, -newDistance, order++);
            }
        }
    }
    return makeRoute(start, -1, parent, visitedOrder);
}

// Recursive DFS with backtracking.
void CityGraph::explorePaths(int current, int roadsLeft, vector<bool>& onPath,
                             Route& route, vector<Route>& found) const {
    onPath[current] = true;
    route.path.push_back(current);

    if (locations[current].kind == SAFE_ZONE) {
        found.push_back(route);
        found.back().found = true;
    } else if (roadsLeft > 0) {
        for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
            const Road& road = roads[edge->roadId];
            if (road.blocked || onPath[edge->to]) continue;
            route.km += road.km;
            explorePaths(edge->to, roadsLeft - 1, onPath, route, found);
            route.km -= road.km;
        }
    }

    route.path.pop_back();
    onPath[current] = false;
}

vector<Route> CityGraph::allPaths(int start, int maxRoads) const {
    vector<bool> onPath(locations.size(), false);
    vector<Route> found;
    Route route;
    explorePaths(start, maxRoads, onPath, route, found);

    // The heap gives the shortest path first
    PriorityQueue shortest;
    for (int i = 0; i < (int)found.size(); i++) shortest.insert(i, -found[i].km, i);
    vector<Route> sorted;
    while (!shortest.isEmpty()) sorted.push_back(found[shortest.removeHighest().value]);
    return sorted;
}

// BFS from all safe zones together. Places it misses are cut off.
vector<int> CityGraph::cutOffLocations() const {
    vector<bool> reached = locationsOfKind(SAFE_ZONE);
    Queue<int> queue;
    for (int i = 0; i < (int)locations.size(); i++)
        if (reached[i]) queue.enqueue(i);

    while (!queue.isEmpty()) {
        int current = queue.dequeue();
        for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
            if (roads[edge->roadId].blocked || reached[edge->to]) continue;
            reached[edge->to] = true;
            queue.enqueue(edge->to);
        }
    }

    vector<int> cutOff;
    for (int i = 0; i < (int)locations.size(); i++)
        if (!reached[i]) cutOff.push_back(i);
    return cutOff;
}

// Kruskal's algorithm. Open roads cost 0 and blocked roads cost their length,
// so the blocked roads it picks are the cheapest repair plan.
RepairPlan CityGraph::repairPlan() const {
    RepairPlan plan;

    UnionFind now(locations.size());
    for (const Road& road : roads)
        if (!road.blocked) now.unite(road.from, road.to);
    plan.partsBefore = now.groupCount();
    for (int i = 0; i < (int)locations.size(); i++) plan.group.push_back(now.find(i));

    PriorityQueue cheapest;
    for (int i = 0; i < (int)roads.size(); i++) {
        double cost = roads[i].blocked ? roads[i].km : 0;
        cheapest.insert(i, -cost, i);   // negative = cheapest first
    }

    UnionFind joined(locations.size());
    while (!cheapest.isEmpty()) {
        int id = cheapest.removeHighest().value;
        if (!joined.unite(roads[id].from, roads[id].to)) continue;
        if (roads[id].blocked) {
            plan.roads.push_back(id);
            plan.km += roads[id].km;
        }
    }
    return plan;
}

// ---- Graph editor ----

int CityGraph::addPlace(const string& name, LocationKind kind, double lat, double lng) {
    if (name.empty() || name.size() > 40 || placeIndex.find(name) != -1) return -1;
    addLocation(name, kind, lat, lng);
    return locations.size() - 1;
}

// Haversine distance, times 1.25 because streets bend.
static double roadKm(const Location& a, const Location& b) {
    const double RADIUS = 6371, TO_RADIANS = 3.14159265358979 / 180;
    double dLat = (b.lat - a.lat) * TO_RADIANS, dLng = (b.lng - a.lng) * TO_RADIANS;
    double h = sin(dLat / 2) * sin(dLat / 2) +
               cos(a.lat * TO_RADIANS) * cos(b.lat * TO_RADIANS) * sin(dLng / 2) * sin(dLng / 2);
    double km = 2 * RADIUS * asin(sqrt(h)) * 1.25;
    return round(km * 10) / 10;
}

int CityGraph::linkPlaces(int from, int to) {
    if (!hasLocation(from) || !hasLocation(to) || from == to) return -1;
    for (EdgeNode* edge = locations[from].edges; edge != nullptr; edge = edge->next)
        if (edge->to == to) return -1;   // already joined
    double km = roadKm(locations[from], locations[to]);
    addRoad(from, to, km < 0.1 ? 0.1 : km);
    return roads.size() - 1;
}

void CityGraph::resetToBase() {
    for (int i = 0; i < (int)locations.size(); i++) {
        EdgeNode** link = &locations[i].edges;
        while (*link != nullptr) {
            if ((*link)->roadId >= baseRoads || i >= basePlaces) {
                EdgeNode* old = *link;
                *link = old->next;
                delete old;
            } else {
                link = &(*link)->next;
            }
        }
    }
    for (int i = basePlaces; i < (int)locations.size(); i++) placeIndex.remove(locations[i].name);
    locations.resize(basePlaces);
    roads.resize(baseRoads);
}
