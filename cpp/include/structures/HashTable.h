// Hash table with separate chaining. Keys are saved in lower case.
#pragma once
#include <string>
using namespace std;

struct HashNode {
    string key;
    int value;
    HashNode* next;
};

class HashTable {
    static const int BUCKETS = 31;   // prime, so keys spread evenly
    HashNode* buckets[BUCKETS];

public:
    static string lowerCase(const string& text) {
        string result = text;
        for (char& c : result)
            if (c >= 'A' && c <= 'Z') c = c - 'A' + 'a';
        return result;
    }

    // djb2 hash: hash = hash * 33 + character
    static int bucketOf(const string& key) {
        unsigned long hash = 5381;
        for (char c : key) hash = hash * 33 + (unsigned char)c;
        return hash % BUCKETS;
    }

    HashTable() {
        for (int i = 0; i < BUCKETS; i++) buckets[i] = nullptr;
    }

    ~HashTable() {
        for (int i = 0; i < BUCKETS; i++) {
            while (buckets[i] != nullptr) {
                HashNode* next = buckets[i]->next;
                delete buckets[i];
                buckets[i] = next;
            }
        }
    }

    HashTable(const HashTable&) = delete;
    HashTable& operator=(const HashTable&) = delete;

    int bucketCount() const { return BUCKETS; }
    HashNode* bucket(int index) const { return buckets[index]; }

    // Adds at the front of the bucket's list. O(1)
    void insert(const string& name, int value) {
        string key = lowerCase(name);
        int index = bucketOf(key);
        buckets[index] = new HashNode{key, value, buckets[index]};
    }

    // Updates the key, or adds it. O(1) on average
    void set(const string& name, int value) {
        string key = lowerCase(name);
        for (HashNode* node = buckets[bucketOf(key)]; node != nullptr; node = node->next) {
            if (node->key == key) {
                node->value = value;
                return;
            }
        }
        insert(name, value);
    }

    // O(1) on average
    bool remove(const string& name) {
        string key = lowerCase(name);
        HashNode** link = &buckets[bucketOf(key)];
        while (*link != nullptr && (*link)->key != key) link = &(*link)->next;
        if (*link == nullptr) return false;
        HashNode* node = *link;
        *link = node->next;
        delete node;
        return true;
    }

    // Returns the value, or -1. steps counts the nodes checked in the chain.
    int find(const string& name, int* steps = nullptr) const {
        string key = lowerCase(name);
        int checked = 0;
        for (HashNode* node = buckets[bucketOf(key)]; node != nullptr; node = node->next) {
            checked++;
            if (node->key == key) {
                if (steps != nullptr) *steps = checked;
                return node->value;
            }
        }
        if (steps != nullptr) *steps = checked;
        return -1;
    }
};
