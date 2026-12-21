// AVL tree (self-balancing BST).
// Maps an incident ID to its list node, so a search takes O(log n) instead of O(n).
#pragma once
#include <vector>
#include "IncidentList.h"
using namespace std;

struct AVLNode {
    int id;
    IncidentNode* record;
    int height;
    AVLNode* left;
    AVLNode* right;
    AVLNode(int id, IncidentNode* record)
        : id(id), record(record), height(1), left(nullptr), right(nullptr) {}
};

class AVLTree {
    AVLNode* root;

    static int heightOf(AVLNode* node) { return node == nullptr ? 0 : node->height; }

    static void updateHeight(AVLNode* node) {
        int left = heightOf(node->left), right = heightOf(node->right);
        node->height = 1 + (left > right ? left : right);
    }

    static AVLNode* rotateRight(AVLNode* node) {
        AVLNode* newRoot = node->left;
        node->left = newRoot->right;
        newRoot->right = node;
        updateHeight(node);
        updateHeight(newRoot);
        return newRoot;
    }

    static AVLNode* rotateLeft(AVLNode* node) {
        AVLNode* newRoot = node->right;
        node->right = newRoot->left;
        newRoot->left = node;
        updateHeight(node);
        updateHeight(newRoot);
        return newRoot;
    }

    // Fix the four cases: LL, LR, RR, RL.
    static AVLNode* balance(AVLNode* node) {
        updateHeight(node);
        int factor = balanceFactor(node);
        if (factor > 1) {
            if (balanceFactor(node->left) < 0) node->left = rotateLeft(node->left);
            return rotateRight(node);
        }
        if (factor < -1) {
            if (balanceFactor(node->right) > 0) node->right = rotateRight(node->right);
            return rotateLeft(node);
        }
        return node;
    }

    static AVLNode* insert(AVLNode* node, int id, IncidentNode* record) {
        if (node == nullptr) return new AVLNode(id, record);
        if (id < node->id) node->left = insert(node->left, id, record);
        else if (id > node->id) node->right = insert(node->right, id, record);
        return balance(node);
    }

    static AVLNode* remove(AVLNode* node, int id) {
        if (node == nullptr) return nullptr;
        if (id < node->id) {
            node->left = remove(node->left, id);
        } else if (id > node->id) {
            node->right = remove(node->right, id);
        } else if (node->left == nullptr || node->right == nullptr) {
            AVLNode* child = node->left != nullptr ? node->left : node->right;
            delete node;
            return child;
        } else {
            // Two children: copy the smallest node of the right side, then remove it
            AVLNode* smallest = node->right;
            while (smallest->left != nullptr) smallest = smallest->left;
            node->id = smallest->id;
            node->record = smallest->record;
            node->right = remove(node->right, smallest->id);
        }
        return balance(node);
    }

    static void clear(AVLNode* node) {
        if (node == nullptr) return;
        clear(node->left);
        clear(node->right);
        delete node;
    }

public:
    AVLTree() : root(nullptr) {}
    ~AVLTree() { clear(); }
    AVLTree(const AVLTree&) = delete;
    AVLTree& operator=(const AVLTree&) = delete;

    static int balanceFactor(AVLNode* node) {
        return heightOf(node->left) - heightOf(node->right);
    }

    AVLNode* getRoot() const { return root; }
    int height() const { return heightOf(root); }
    void insert(int id, IncidentNode* record) { root = insert(root, id, record); }
    void remove(int id) { root = remove(root, id); }

    void clear() {
        clear(root);
        root = nullptr;
    }

    // Returns the record or nullptr. If path is given, visited IDs are added to it.
    IncidentNode* find(int id, vector<int>* path = nullptr) const {
        AVLNode* node = root;
        while (node != nullptr) {
            if (path != nullptr) path->push_back(node->id);
            if (id == node->id) return node->record;
            node = id < node->id ? node->left : node->right;
        }
        return nullptr;
    }
};
