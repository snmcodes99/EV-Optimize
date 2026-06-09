CXX = g++
CXXFLAGS = -std=c++17 -O2 -Wall

TARGET = optimizer

SRCS = main.cpp graph.cpp dijkstra.cpp cost_function.cpp greedy_optimizer.cpp
OBJS = $(SRCS:.cpp=.o)

$(TARGET): $(OBJS)
	$(CXX) $(CXXFLAGS) -o $(TARGET) $(OBJS)

%.o: %.cpp
	$(CXX) $(CXXFLAGS) -c $< -o $@

clean:
	rm -f $(OBJS) $(TARGET)

.PHONY: clean
