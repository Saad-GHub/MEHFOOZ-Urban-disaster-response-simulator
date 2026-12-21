// Quick, heap and insertion sort with comparison counts.
// Order: most urgent first, then smaller ID.
#pragma once
#include <vector>
#include "Incident.h"
using namespace std;

struct SortReport {
    vector<int> order;     // incident IDs after sorting
    int comparisons = 0;
    int swaps = 0;
};

class Sorter {
    int comparisons = 0;
    int swaps = 0;

    bool before(const Incident& a, const Incident& b) {
        comparisons++;
        if (a.urgency != b.urgency) return a.urgency > b.urgency;
        return a.id < b.id;
    }

    void exchange(vector<Incident>& items, int i, int j) {
        if (i == j) return;
        Incident temp = items[i];
        items[i] = items[j];
        items[j] = temp;
        swaps++;
    }

    // Lomuto partition
    int partition(vector<Incident>& items, int low, int high) {
        int boundary = low;
        for (int i = low; i < high; i++)
            if (before(items[i], items[high])) exchange(items, i, boundary++);
        exchange(items, boundary, high);
        return boundary;
    }

    void quickSort(vector<Incident>& items, int low, int high) {
        if (low >= high) return;
        int pivot = partition(items, low, high);
        quickSort(items, low, pivot - 1);
        quickSort(items, pivot + 1, high);
    }

    // The item that belongs last sits at the root.
    void siftDown(vector<Incident>& items, int index, int size) {
        while (true) {
            int left = 2 * index + 1, right = left + 1, last = index;
            if (left < size && before(items[last], items[left])) last = left;
            if (right < size && before(items[last], items[right])) last = right;
            if (last == index) return;
            exchange(items, index, last);
            index = last;
        }
    }

    SortReport finish(const vector<Incident>& items) {
        SortReport report;
        for (const Incident& item : items) report.order.push_back(item.id);
        report.comparisons = comparisons;
        report.swaps = swaps;
        comparisons = swaps = 0;
        return report;
    }

public:
    // Average O(n log n), worst O(n^2)
    SortReport quick(vector<Incident> items) {
        quickSort(items, 0, (int)items.size() - 1);
        return finish(items);
    }

    // Always O(n log n)
    SortReport heap(vector<Incident> items) {
        int size = items.size();
        for (int i = size / 2 - 1; i >= 0; i--) siftDown(items, i, size);
        for (int end = size - 1; end > 0; end--) {
            exchange(items, 0, end);
            siftDown(items, 0, end);
        }
        return finish(items);
    }

    // O(n^2), but fast when the list is nearly sorted
    SortReport insertion(vector<Incident> items) {
        for (int i = 1; i < (int)items.size(); i++)
            for (int j = i; j > 0 && before(items[j], items[j - 1]); j--) exchange(items, j, j - 1);
        return finish(items);
    }
};
