// General tree of disaster types. The leaves are the types a user can report.
#pragma once
#include <string>
#include <vector>
#include "CityGraph.h"
#include "Queue.h"
using namespace std;

struct TreeNode {
    string name;
    LocationKind responder;       // kind of station that handles this type
    vector<TreeNode*> children;
    TreeNode(const string& name, LocationKind responder) : name(name), responder(responder) {}
    bool isLeaf() const { return children.empty(); }
};

class DisasterTree {
    TreeNode* root;

    static TreeNode* addChild(TreeNode* parent, const string& name, LocationKind responder) {
        TreeNode* child = new TreeNode(name, responder);
        parent->children.push_back(child);
        return child;
    }

    static void clear(TreeNode* node) {
        for (TreeNode* child : node->children) clear(child);
        delete node;
    }

    static TreeNode* find(TreeNode* node, const string& name) {
        if (node->name == name) return node;
        for (TreeNode* child : node->children) {
            TreeNode* result = find(child, name);
            if (result != nullptr) return result;
        }
        return nullptr;
    }

    static void preOrder(TreeNode* node, vector<string>& output) {
        output.push_back(node->name);
        for (TreeNode* child : node->children) preOrder(child, output);
    }

    static void postOrder(TreeNode* node, vector<string>& output) {
        for (TreeNode* child : node->children) postOrder(child, output);
        output.push_back(node->name);
    }

public:
    DisasterTree() {
        root = new TreeNode("All Disasters", AREA);

        TreeNode* natural = addChild(root, "Natural", FIRE_STATION);
        addChild(natural, "Earthquake", FIRE_STATION);
        addChild(natural, "Flood", FIRE_STATION);
        addChild(natural, "Landslide", FIRE_STATION);

        TreeNode* fire = addChild(root, "Fire", FIRE_STATION);
        addChild(fire, "Building Fire", FIRE_STATION);
        addChild(fire, "Gas Leak", FIRE_STATION);
        addChild(fire, "Electrical Fire", FIRE_STATION);

        TreeNode* medical = addChild(root, "Medical", HOSPITAL);
        addChild(medical, "Mass Injury", HOSPITAL);
        addChild(medical, "Disease Outbreak", HOSPITAL);

        TreeNode* security = addChild(root, "Public Safety", POLICE);
        addChild(security, "Road Accident", POLICE);
        addChild(security, "Crowd Panic", POLICE);
        addChild(security, "Missing Person", POLICE);
    }
    ~DisasterTree() { clear(root); }
    DisasterTree(const DisasterTree&) = delete;
    DisasterTree& operator=(const DisasterTree&) = delete;

    TreeNode* getRoot() const { return root; }
    TreeNode* find(const string& name) const { return find(root, name); }

    // order is "PRE", "POST" or "LEVEL"
    vector<string> traverse(const string& order) const {
        vector<string> output;
        if (order == "PRE") {
            preOrder(root, output);
        } else if (order == "POST") {
            postOrder(root, output);
        } else {
            Queue<TreeNode*> queue;
            queue.enqueue(root);
            while (!queue.isEmpty()) {
                TreeNode* node = queue.dequeue();
                output.push_back(node->name);
                for (TreeNode* child : node->children) queue.enqueue(child);
            }
        }
        return output;
    }
};
