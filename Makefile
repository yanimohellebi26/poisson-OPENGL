CXX ?= g++
CXXFLAGS ?= -O2 -Wall -Wextra
LDLIBS = -lglut -lGLU -lGL -ljpeg

poisson: Poisson.cpp geometrie.cpp geometrie.h
	$(CXX) $(CXXFLAGS) Poisson.cpp geometrie.cpp -o $@ $(LDLIBS)

build/test_geometrie: tests/test_geometrie.cpp geometrie.cpp geometrie.h
	mkdir -p build
	$(CXX) $(CXXFLAGS) -I. tests/test_geometrie.cpp geometrie.cpp -o $@

# Tests de la géométrie : ni écran ni OpenGL nécessaires
test: build/test_geometrie
	./build/test_geometrie

# Sommets calculés en C++, auxquels les tests de web/ comparent le portage TypeScript
reference: tests/reference.cpp geometrie.cpp geometrie.h
	mkdir -p build
	$(CXX) $(CXXFLAGS) -I. tests/reference.cpp geometrie.cpp -o build/reference
	./build/reference > web/tests/reference.json

# Test du rendu : écran requis (ou xvfb-run) et ImageMagick
test-rendu: poisson
	bash tests/test_rendu.sh

clean:
	rm -f poisson build/test_geometrie build/reference

.PHONY: test test-rendu reference clean
