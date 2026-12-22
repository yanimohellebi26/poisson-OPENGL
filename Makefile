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

# Test du rendu : écran requis (ou xvfb-run) et ImageMagick
test-rendu: poisson
	bash tests/test_rendu.sh

clean:
	rm -f poisson build/test_geometrie

.PHONY: test test-rendu clean
