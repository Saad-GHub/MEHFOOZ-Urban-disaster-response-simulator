// Queue (FIFO) made of linked nodes.
#pragma once

template <class T>
struct QueueNode {
    T data;
    QueueNode* next;
    QueueNode(const T& value) : data(value), next(nullptr) {}
};

template <class T>
class Queue {
protected:
    QueueNode<T>* front;
    QueueNode<T>* rear;
    int count;

public:
    Queue() : front(nullptr), rear(nullptr), count(0) {}
    ~Queue() { clear(); }
    Queue(const Queue&) = delete;
    Queue& operator=(const Queue&) = delete;

    bool isEmpty() const { return front == nullptr; }
    int size() const { return count; }
    QueueNode<T>* getFront() const { return front; }

    // O(1)
    void enqueue(const T& value) {
        QueueNode<T>* node = new QueueNode<T>(value);
        if (isEmpty()) front = node;
        else rear->next = node;
        rear = node;
        count++;
    }

    // Call isEmpty() first. O(1)
    T dequeue() {
        QueueNode<T>* node = front;
        T value = node->data;
        front = front->next;
        if (front == nullptr) rear = nullptr;
        delete node;
        count--;
        return value;
    }

    void clear() {
        while (!isEmpty()) dequeue();
    }
};
