// Priority queue (max heap in an array). Used for triage and Dijkstra.
#pragma once
#include <vector>
using namespace std;

struct HeapItem {
    int value;         // incident ID, or vertex number in Dijkstra
    double priority;   // bigger leaves first
    int order;         // breaks ties, smaller leaves first
};

class PriorityQueue {
    vector<HeapItem> heap;

    static bool isHigher(const HeapItem& a, const HeapItem& b) {
        if (a.priority != b.priority) return a.priority > b.priority;
        return a.order < b.order;
    }

    void swapItems(int i, int j) {
        HeapItem temp = heap[i];
        heap[i] = heap[j];
        heap[j] = temp;
    }

    void heapifyUp(int index) {
        while (index > 0) {
            int parent = (index - 1) / 2;
            if (!isHigher(heap[index], heap[parent])) return;
            swapItems(index, parent);
            index = parent;
        }
    }

    void heapifyDown(int index) {
        int size = heap.size();
        while (true) {
            int left = 2 * index + 1;
            int right = 2 * index + 2;
            int best = index;
            if (left < size && isHigher(heap[left], heap[best])) best = left;
            if (right < size && isHigher(heap[right], heap[best])) best = right;
            if (best == index) return;
            swapItems(index, best);
            index = best;
        }
    }

    void removeAt(int index) {
        heap[index] = heap.back();
        heap.pop_back();
        if (index < (int)heap.size()) {
            heapifyUp(index);
            heapifyDown(index);
        }
    }

public:
    bool isEmpty() const { return heap.empty(); }
    int size() const { return heap.size(); }
    const vector<HeapItem>& items() const { return heap; }
    const HeapItem& highest() const { return heap[0]; }
    void clear() { heap.clear(); }

    // O(log n)
    void insert(int value, double priority, int order) {
        heap.push_back({value, priority, order});
        heapifyUp(heap.size() - 1);
    }

    // Remove the item with the highest priority. Call isEmpty() first. O(log n)
    HeapItem removeHighest() {
        HeapItem item = heap[0];
        removeAt(0);
        return item;
    }

    // Remove a given value from anywhere in the heap. O(n)
    bool remove(int value) {
        for (int i = 0; i < (int)heap.size(); i++) {
            if (heap[i].value == value) {
                removeAt(i);
                return true;
            }
        }
        return false;
    }
};
