// The same simulator as a menu program.
#include <iostream>
#include <string>
#include <vector>
#include "Simulator.h"
using namespace std;

// Throws away the rest of the typed line.
static void skipLine() {
    string rest;
    getline(cin, rest);
}

static int readNumber(const string& question) {
    int number;
    cout << question;
    while (!(cin >> number)) {
        if (cin.eof()) return 0;
        cin.clear();
        skipLine();
        cout << "Please enter a number: ";
    }
    skipLine();
    return number;
}

static string readText(const string& question) {
    string text;
    cout << question;
    getline(cin, text);
    return text;
}

static void showIncidents(const Simulator& simulator) {
    if (simulator.getIncidents().isEmpty()) {
        cout << "The incident list is empty.\n";
        return;
    }
    const vector<Location>& locations = simulator.getCity().getLocations();
    for (IncidentNode* node = simulator.getIncidents().getHead(); node != nullptr; node = node->next) {
        const Incident& incident = node->data;
        cout << "#" << incident.id << "  " << incident.type << " at "
             << locations[incident.location].name << "  [" << urgencyName(incident.urgency)
             << ", " << statusName(incident.status) << "]\n";
    }
}

static void showLocations(const Simulator& simulator) {
    const vector<Location>& locations = simulator.getCity().getLocations();
    for (int i = 0; i < (int)locations.size(); i++)
        cout << i << ". " << locations[i].name
             << (locations[i].kind == SAFE_ZONE ? " (safe zone)" : "") << "\n";
}

static void showRoads(const Simulator& simulator) {
    const CityGraph& city = simulator.getCity();
    for (int i = 0; i < (int)city.getRoads().size(); i++) {
        const Road& road = city.getRoads()[i];
        cout << i << ". " << city.getLocations()[road.from].name << " - "
             << city.getLocations()[road.to].name << "  " << road.km << " km"
             << (road.blocked ? "  BLOCKED" : "") << "\n";
    }
}

static void showTree(TreeNode* node, int level) {
    cout << string(level * 4, ' ') << node->name << "\n";
    for (TreeNode* child : node->children) showTree(child, level + 1);
}

static void showRoute(const Simulator& simulator, const string& name, const Route& route) {
    cout << name << ": ";
    if (!route.found) {
        cout << "no open route to a safe zone.\n";
        return;
    }
    for (int i = 0; i < (int)route.path.size(); i++)
        cout << (i > 0 ? " -> " : "") << simulator.getCity().getLocations()[route.path[i]].name;
    cout << "  (" << route.km << " km)\n";
}

static void addIncident(Simulator& simulator) {
    Incident incident;
    incident.id = readNumber("Incident ID: ");
    showTree(simulator.getDisasters().getRoot(), 0);
    incident.type = readText("Type (exact name of a last-level item): ");
    showLocations(simulator);
    incident.location = readNumber("Location number: ");
    incident.urgency = readNumber("Urgency (1 low - 5 critical): ");
    incident.details = readText("Details: ");
    cout << simulator.addIncident(incident).message << "\n";
}

static void searchIncident(const Simulator& simulator) {
    SearchReport report = simulator.search(readNumber("Incident ID: "));
    cout << (report.node != nullptr ? "Found" : "Not found") << ". Linked list checked "
         << report.listSteps << " nodes, AVL tree checked " << report.treePath.size() << ".\n";
}

static void findRoutes(const Simulator& simulator) {
    showLocations(simulator);
    int start = readNumber("Start location: ");
    const CityGraph& city = simulator.getCity();
    if (!city.hasLocation(start)) {
        cout << "That location does not exist.\n";
        return;
    }
    vector<bool> safeZones = city.locationsOfKind(SAFE_ZONE);
    showRoute(simulator, "BFS     ", city.bfs(start, safeZones));
    showRoute(simulator, "DFS     ", city.dfs(start, safeZones));
    showRoute(simulator, "Dijkstra", city.dijkstra(start, safeZones));
}

int main() {
    Simulator simulator;
    simulator.loadScenario("EARTHQUAKE");
    cout << "MEHFOOZ - Right help, right route, right time\n"
         << "Urban Disaster Response & Evacuation Simulator\n"
         << "The earthquake scenario is loaded.\n";

    while (true) {
        cout << "\n 1. Show incidents        2. Report incident     3. Search by ID\n"
             << " 4. Delete incident       5. Request response    6. Send team (oldest first)\n"
             << " 7. Send team (urgent)    8. Resolve incident    9. Block or open a road\n"
             << "10. Find safe route      11. Disaster tree      12. Undo\n"
             << "13. Redo                  0. Exit\n";
        Result result = {true, "", Route()};
        switch (readNumber("Choose: ")) {
            case 0:  return 0;
            case 1:  showIncidents(simulator); break;
            case 2:  addIncident(simulator); break;
            case 3:  searchIncident(simulator); break;
            case 4:  result = simulator.deleteIncident(readNumber("Incident ID: ")); break;
            case 5:  result = simulator.requestResponse(readNumber("Incident ID: ")); break;
            case 6:  result = simulator.dispatchNext(false); break;
            case 7:  result = simulator.dispatchNext(true); break;
            case 8:  result = simulator.resolveIncident(readNumber("Incident ID: ")); break;
            case 9:  showRoads(simulator);
                     result = simulator.toggleRoad(readNumber("Road number: ")); break;
            case 10: findRoutes(simulator); break;
            case 11: showTree(simulator.getDisasters().getRoot(), 0); break;
            case 12: result = simulator.undo(); break;
            case 13: result = simulator.redo(); break;
            default: cout << "Choose a number from the menu.\n";
        }
        if (!result.message.empty()) cout << result.message << "\n";
    }
}
