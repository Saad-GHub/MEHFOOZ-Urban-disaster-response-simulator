// More graph algorithms: spanning trees, Floyd-Warshall, search traces.
#include <string>
#include <vector>
#include "CityGraph.h"
#include "PriorityQueue.h"
#include "Queue.h"
#include "Stack.h"
#include "UnionFind.h"
using namespace std;

static const double VERY_FAR = 1e9;

// Dijkstra to every place. O(E log E)
vector<double> CityGraph::distancesFrom(int start) const {
    vector<double> distance(locations.size(), VERY_FAR);
    vector<bool> done(locations.size(), false);
    PriorityQueue closest;
    int order = 0;

    distance[start] = 0;
    closest.insert(start, 0, order++);
    while (!closest.isEmpty()) {
        int current = closest.removeHighest().value;
        if (done[current]) continue;
        done[current] = true;
        for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
            if (roads[edge->roadId].blocked) continue;
            double newDistance = distance[current] + roads[edge->roadId].km;
            if (newDistance < distance[edge->to]) {
                distance[edge->to] = newDistance;
                closest.insert(edge->to, -newDistance, order++);
            }
        }
    }
    for (double& value : distance)
        if (value >= VERY_FAR) value = -1;
    return distance;
}

// ---- Step-by-step trace ----

static vector<double> known(const vector<double>& distance) {
    vector<double> copy = distance;
    for (double& value : copy)
        if (value >= VERY_FAR) value = -1;
    return copy;
}

// Runs a search and saves the queue, stack or heap contents after every step.
vector<TraceStep> CityGraph::trace(const string& algorithm, int start) const {
    vector<TraceStep> steps;
    int size = locations.size();
    vector<double> distance(size, VERY_FAR);
    vector<bool> seen(size, false);
    distance[start] = 0;

    if (algorithm == "DIJKSTRA") {
        PriorityQueue heap;
        int order = 0;
        heap.insert(start, 0, order++);
        while (!heap.isEmpty()) {
            int current = heap.removeHighest().value;
            if (seen[current]) continue;
            seen[current] = true;
            for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
                if (roads[edge->roadId].blocked) continue;
                double newDistance = distance[current] + roads[edge->roadId].km;
                if (newDistance < distance[edge->to]) {
                    distance[edge->to] = newDistance;
                    heap.insert(edge->to, -newDistance, order++);
                }
            }
            TraceStep step{current, {}, known(distance)};
            for (const HeapItem& item : heap.items()) step.frontier.push_back(item.value);
            steps.push_back(step);
            if (locations[current].kind == SAFE_ZONE) break;
        }
    } else if (algorithm == "BFS") {
        Queue<int> queue;
        queue.enqueue(start);
        seen[start] = true;
        while (!queue.isEmpty()) {
            int current = queue.dequeue();
            for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
                if (roads[edge->roadId].blocked || seen[edge->to]) continue;
                seen[edge->to] = true;
                distance[edge->to] = distance[current] + roads[edge->roadId].km;
                queue.enqueue(edge->to);
            }
            TraceStep step{current, {}, known(distance)};
            for (QueueNode<int>* node = queue.getFront(); node != nullptr; node = node->next)
                step.frontier.push_back(node->data);
            steps.push_back(step);
            if (locations[current].kind == SAFE_ZONE) break;
        }
    } else {   // DFS
        Stack<int> stack;
        stack.push(start);
        while (!stack.isEmpty()) {
            int current = stack.pop();
            if (seen[current]) continue;
            seen[current] = true;
            for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
                if (roads[edge->roadId].blocked || seen[edge->to]) continue;
                if (distance[edge->to] >= VERY_FAR) distance[edge->to] = distance[current] + roads[edge->roadId].km;
                stack.push(edge->to);
            }
            TraceStep step{current, {}, known(distance)};
            for (StackNode<int>* node = stack.getTop(); node != nullptr; node = node->next)
                step.frontier.push_back(node->data);
            steps.push_back(step);
            if (locations[current].kind == SAFE_ZONE) break;
        }
    }
    return steps;
}

// ---- Spanning trees ----

// Prim: always add the shortest road that reaches a new place.
// Priorities are negative because the heap is a max heap.
// If the city is split, it starts again in the next piece.
TreeResult CityGraph::prim() const {
    TreeResult result;
    vector<bool> inTree(locations.size(), false);
    int order = 0;

    for (int root = 0; root < (int)locations.size(); root++) {
        if (inTree[root]) continue;
        PriorityQueue edges;   // value = road id
        inTree[root] = true;
        for (EdgeNode* edge = locations[root].edges; edge != nullptr; edge = edge->next)
            if (!roads[edge->roadId].blocked) edges.insert(edge->roadId, -roads[edge->roadId].km, order++);

        while (!edges.isEmpty()) {
            int id = edges.removeHighest().value;
            result.checks++;
            const Road& road = roads[id];
            if (inTree[road.from] && inTree[road.to]) continue;
            int added = inTree[road.from] ? road.to : road.from;
            inTree[added] = true;
            result.roads.push_back(id);
            result.km += road.km;
            for (EdgeNode* edge = locations[added].edges; edge != nullptr; edge = edge->next)
                if (!roads[edge->roadId].blocked && !inTree[edge->to])
                    edges.insert(edge->roadId, -roads[edge->roadId].km, order++);
        }
    }
    return result;
}

// Kruskal: take roads from shortest to longest, skip those that make a cycle.
// The heap gives the shortest road first.
TreeResult CityGraph::kruskal() const {
    TreeResult result;
    PriorityQueue shortest;
    for (int i = 0; i < (int)roads.size(); i++)
        if (!roads[i].blocked) shortest.insert(i, -roads[i].km, i);

    UnionFind joined(locations.size());
    while (!shortest.isEmpty()) {
        int id = shortest.removeHighest().value;
        result.checks++;
        if (!joined.unite(roads[id].from, roads[id].to)) continue;
        result.roads.push_back(id);
        result.km += roads[id].km;
    }
    return result;
}

// ---- Floyd-Warshall ----

// For each place k, check if going through k makes i -> j shorter. O(V^3)
AllPairs CityGraph::floydWarshall() const {
    int size = locations.size();
    AllPairs answer;
    answer.distance.assign(size, vector<double>(size, VERY_FAR));
    answer.next.assign(size, vector<int>(size, -1));

    for (int i = 0; i < size; i++) {
        answer.distance[i][i] = 0;
        answer.next[i][i] = i;
    }
    for (const Road& road : roads) {
        if (road.blocked || road.km >= answer.distance[road.from][road.to]) continue;
        answer.distance[road.from][road.to] = answer.distance[road.to][road.from] = road.km;
        answer.next[road.from][road.to] = road.to;
        answer.next[road.to][road.from] = road.from;
    }
    for (int k = 0; k < size; k++)
        for (int i = 0; i < size; i++)
            for (int j = 0; j < size; j++)
                if (answer.distance[i][k] + answer.distance[k][j] < answer.distance[i][j]) {
                    answer.distance[i][j] = answer.distance[i][k] + answer.distance[k][j];
                    answer.next[i][j] = answer.next[i][k];
                }

    for (vector<double>& row : answer.distance)
        for (double& value : row)
            if (value >= VERY_FAR) value = -1;
    return answer;
}

// ---- Spread layers ----

// BFS from many places at once. hops[v] = roads to the nearest source, or -1.
vector<int> CityGraph::hopsFrom(const vector<int>& sources, int maxHops) const {
    vector<int> hops(locations.size(), -1);
    Queue<int> queue;
    for (int source : sources) {
        if (hops[source] == 0) continue;
        hops[source] = 0;
        queue.enqueue(source);
    }
    while (!queue.isEmpty()) {
        int current = queue.dequeue();
        if (hops[current] == maxHops) continue;
        for (EdgeNode* edge = locations[current].edges; edge != nullptr; edge = edge->next) {
            if (roads[edge->roadId].blocked || hops[edge->to] != -1) continue;
            hops[edge->to] = hops[current] + 1;
            queue.enqueue(edge->to);
        }
    }
    return hops;
}
