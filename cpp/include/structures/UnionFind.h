// Union-Find (disjoint sets), used by Kruskal's algorithm.
#pragma once
#include <vector>
using namespace std;

class UnionFind {
    vector<int> parent;   // a leader is its own parent
    vector<int> rank;     // rough tree height
    int groups;

public:
    UnionFind(int size) : parent(size), rank(size, 0), groups(size) {
        for (int i = 0; i < size; i++) parent[i] = i;
    }

    int groupCount() const { return groups; }

    // Finds the leader, with path compression.
    int find(int x) {
        if (parent[x] != x) parent[x] = find(parent[x]);
        return parent[x];
    }

    // Returns false if both are already in one group.
    bool unite(int a, int b) {
        int leaderA = find(a);
        int leaderB = find(b);
        if (leaderA == leaderB) return false;

        // Union by rank: shorter tree goes under the taller one
        if (rank[leaderA] < rank[leaderB]) {
            int temp = leaderA;
            leaderA = leaderB;
            leaderB = temp;
        }
        parent[leaderB] = leaderA;
        if (rank[leaderA] == rank[leaderB]) rank[leaderA]++;
        groups--;
        return true;
    }
};
