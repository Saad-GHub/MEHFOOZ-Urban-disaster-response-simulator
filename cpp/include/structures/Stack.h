// Stack (LIFO) made of linked nodes.
#pragma once

template <class T>
struct StackNode {
    T data;
    StackNode* next;
    StackNode(const T& value, StackNode* below) : data(value), next(below) {}
};

template <class T>
class Stack {
protected:
    StackNode<T>* top;
    int count;

public:
    Stack() : top(nullptr), count(0) {}
    ~Stack() { clear(); }
    Stack(const Stack&) = delete;
    Stack& operator=(const Stack&) = delete;

    bool isEmpty() const { return top == nullptr; }
    int size() const { return count; }
    StackNode<T>* getTop() const { return top; }

    // O(1)
    void push(const T& value) {
        top = new StackNode<T>(value, top);
        count++;
    }

    // Call isEmpty() first. O(1)
    T pop() {
        StackNode<T>* node = top;
        T value = node->data;
        top = top->next;
        delete node;
        count--;
        return value;
    }

    void clear() {
        while (!isEmpty()) pop();
    }
};
