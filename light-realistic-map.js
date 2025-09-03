class LightRealisticPragueMap {
    constructor() {
        this.mapWidth = 1200;
        this.mapHeight = 800;
        this.gtfsData = {};
        this.shapeGroups = {};
        this.routeShapeMapping = {};
        
        // Reduced Prague bounds for lighter processing
        this.mapBounds = {
            minLat: 49.95,
            maxLat: 50.15,
            minLon: 14.25,
            maxLon: 14.65
        };
    }

    async loadGTFSData() {
        console.log('Loading GTFS data for light version...');
        try {
            const responses = await Promise.all([
                fetch('../jizdnirady/gtfs/routes.txt'),
                fetch('../jizdnirady/gtfs/shapes.txt'),
                fetch('../jizdnirady/gtfs/stops.txt'),
                fetch('../jizdnirady/gtfs/trips.txt')
            ]);

            const [routesText, shapesText, stopsText, tripsText] = await Promise.all(
                responses.map(response => response.text())
            );

            this.gtfsData = {
                routes: this.parseCSV(routesText),
                shapes: this.parseCSV(shapesText).slice(0, 50000), // Limit shapes for lighter processing
                stops: this.parseCSV(stopsText).slice(0, 5000),   // Limit stops for lighter processing  
                trips: this.parseCSV(tripsText).slice(0, 10000)   // Limit trips for lighter processing
            };

            console.log('Light GTFS data loaded:', {
                routes: this.gtfsData.routes.length,
                shapes: this.gtfsData.shapes.length,
                stops: this.gtfsData.stops.length,
                trips: this.gtfsData.trips.length
            });

            this.processLightShapeData();
            this.processLightTripData();
        } catch (error) {
            console.error('Error loading GTFS data:', error);
        }
    }

    parseCSV(text) {
        const lines = text.trim().split('\n');
        const headers = lines[0].split(',');
        return lines.slice(1).map(line => {
            const values = line.split(',');
            const obj = {};
            headers.forEach((header, index) => {
                obj[header] = values[index] || '';
            });
            return obj;
        });
    }

    processLightShapeData() {
        // Lightweight shape processing
        console.log('Processing light shape data...');
        this.shapeGroups = {};
        
        // Process only essential shapes
        this.gtfsData.shapes.forEach((shape, index) => {
            // Skip most points for lighter processing
            if (index % 5 !== 0) return;
            
            if (!this.shapeGroups[shape.shape_id]) {
                this.shapeGroups[shape.shape_id] = [];
            }
            this.shapeGroups[shape.shape_id].push({
                lat: parseFloat(shape.shape_pt_lat),
                lon: parseFloat(shape.shape_pt_lon),
                sequence: parseInt(shape.shape_pt_sequence)
            });
        });

        // Sort and limit points per shape
        Object.keys(this.shapeGroups).forEach(shapeId => {
            this.shapeGroups[shapeId].sort((a, b) => a.sequence - b.sequence);
            // Keep max 50 points per shape for lighter rendering
            if (this.shapeGroups[shapeId].length > 50) {
                this.shapeGroups[shapeId] = this.shapeGroups[shapeId].slice(0, 50);
            }
        });

        console.log('Light shapes processed:', Object.keys(this.shapeGroups).length);
    }

    processLightTripData() {
        // Create lightweight route-shape mapping
        this.routeShapeMapping = {};
        this.gtfsData.trips.forEach(trip => {
            if (trip.shape_id && trip.route_id) {
                // Use first shape found for each route (simplified)
                if (!this.routeShapeMapping[trip.route_id]) {
                    this.routeShapeMapping[trip.route_id] = trip.shape_id;
                }
            }
        });

        console.log('Light route-shape mappings:', Object.keys(this.routeShapeMapping).length);
    }

    async init() {
        await this.loadGTFSData();
        this.createLightMap();
    }

    createLightMap() {
        const mapContainer = document.getElementById('vectorMap');
        mapContainer.innerHTML = '';

        // Create simplified SVG
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', this.mapWidth);
        svg.setAttribute('height', this.mapHeight);
        svg.setAttribute('viewBox', `0 0 ${this.mapWidth} ${this.mapHeight}`);
        svg.style.background = '#f8f9fa';

        // Simple background without complex patterns
        const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        background.setAttribute('width', '100%');
        background.setAttribute('height', '100%');
        background.setAttribute('fill', '#f8f9fa');
        background.setAttribute('stroke', '#e0e0e0');
        background.setAttribute('stroke-width', '1');
        svg.appendChild(background);

        // Add simple Prague background
        this.addSimplePragueBackground(svg);

        // Draw light transit lines
        this.drawLightTransitLines(svg);

        // Draw light stations/stops
        this.drawLightStations(svg);

        // Add simple legend
        this.addSimpleLegend(svg);

        mapContainer.appendChild(svg);
    }

    addSimplePragueBackground(svg) {
        // Simplified Vltava River
        const river = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const riverPath = 'M 300 100 Q 350 200 400 300 Q 450 400 500 500 Q 550 600 600 700';
        river.setAttribute('d', riverPath);
        river.setAttribute('fill', 'none');
        river.setAttribute('stroke', '#4a90e2');
        river.setAttribute('stroke-width', '8');
        river.setAttribute('opacity', '0.7');
        svg.appendChild(river);

        // Simple parks
        const parks = [
            { x: 200, y: 150, width: 80, height: 60 },
            { x: 700, y: 100, width: 100, height: 80 },
            { x: 800, y: 400, width: 90, height: 70 }
        ];

        parks.forEach(park => {
            const parkRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            parkRect.setAttribute('x', park.x);
            parkRect.setAttribute('y', park.y);
            parkRect.setAttribute('width', park.width);
            parkRect.setAttribute('height', park.height);
            parkRect.setAttribute('fill', '#90c695');
            parkRect.setAttribute('opacity', '0.6');
            parkRect.setAttribute('rx', '5');
            svg.appendChild(parkRect);
        });
    }

    drawLightTransitLines(svg) {
        // Draw only essential transit lines
        this.drawLightMetroLines(svg);
        this.drawLightTramLines(svg);
        this.drawLightBusLines(svg);
    }

    drawLightMetroLines(svg) {
        // Draw metro routes (keep all 3 for essential coverage)
        const metroRoutes = this.gtfsData.routes.filter(route => route.route_type === '1');
        console.log('Drawing metro routes:', metroRoutes.length);

        metroRoutes.forEach(route => {
            const shapeId = this.routeShapeMapping[route.route_id];
            if (shapeId && this.shapeGroups[shapeId]) {
                const points = this.shapeGroups[shapeId].map(point => 
                    this.latLonToXY(point.lat, point.lon)
                );
                const color = route.route_color ? `#${route.route_color}` : '#000000';
                this.drawTransitLine(svg, route.route_short_name, color, points, 6, 'metro');
            }
        });
    }

    drawLightTramLines(svg) {
        // Draw only major tram routes (limit to ~15 instead of 40)
        const tramRoutes = this.gtfsData.routes.filter(route => 
            route.route_type === '0' && 
            !route.is_night &&
            parseInt(route.route_short_name) <= 25 // Only trams 1-25
        ).slice(0, 15);
        
        console.log('Drawing light tram routes:', tramRoutes.length);

        tramRoutes.forEach(route => {
            const shapeId = this.routeShapeMapping[route.route_id];
            if (shapeId && this.shapeGroups[shapeId]) {
                const points = this.shapeGroups[shapeId].map(point => 
                    this.latLonToXY(point.lat, point.lon)
                );
                const color = route.route_color ? `#${route.route_color}` : '#7A0603';
                this.drawTransitLine(svg, route.route_short_name, color, points, 3, 'tram');
            }
        });
    }

    drawLightBusLines(svg) {
        // Draw only major bus routes (limit to ~30 instead of 539)
        const majorBusRoutes = this.gtfsData.routes.filter(route => {
            if (route.route_type !== '3') return false;
            const routeNum = parseInt(route.route_short_name);
            // Only major bus routes: 1-50, 100-199, 300-399
            return (routeNum >= 1 && routeNum <= 50) || 
                   (routeNum >= 100 && routeNum <= 199) ||
                   (routeNum >= 300 && routeNum <= 399);
        }).slice(0, 30);
        
        console.log('Drawing light bus routes:', majorBusRoutes.length);

        majorBusRoutes.forEach(route => {
            const shapeId = this.routeShapeMapping[route.route_id];
            if (shapeId && this.shapeGroups[shapeId]) {
                const points = this.shapeGroups[shapeId].map(point => 
                    this.latLonToXY(point.lat, point.lon)
                );
                const color = route.route_color ? `#${route.route_color}` : '#007DA8';
                this.drawTransitLine(svg, route.route_short_name, color, points, 2, 'bus');
            }
        });
    }

    drawTransitLine(svg, routeName, color, points, strokeWidth, type) {
        if (points.length < 2) return;

        let pathData = `M ${points[0].x} ${points[0].y}`;
        for (let i = 1; i < points.length; i++) {
            pathData += ` L ${points[i].x} ${points[i].y}`;
        }

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathData);
        path.setAttribute('stroke', color);
        path.setAttribute('stroke-width', strokeWidth);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('opacity', type === 'bus' ? '0.7' : '1');

        // Simple dash patterns for differentiation
        if (type === 'tram') {
            path.setAttribute('stroke-dasharray', '8,4');
        } else if (type === 'bus') {
            path.setAttribute('stroke-dasharray', '4,2');
        }

        svg.appendChild(path);
    }

    drawLightStations(svg) {
        // Draw only essential stations/stops (much reduced count)
        this.drawLightMetroStations(svg);
        this.drawLightTramStops(svg);
        this.drawLightBusStops(svg);
    }

    drawLightMetroStations(svg) {
        // Keep all metro stations as they're essential
        const metroStops = this.gtfsData.stops.filter(stop => 
            stop.zone_id === 'P' && stop.location_type === '0' &&
            (stop.stop_name.includes('Metro') || this.isMajorStation(stop.stop_name))
        );
        
        console.log('Drawing light metro stations:', metroStops.length);
        
        metroStops.forEach(stop => {
            const coords = this.latLonToXY(parseFloat(stop.stop_lat), parseFloat(stop.stop_lon));
            
            if (isNaN(coords.x) || isNaN(coords.y)) return;
            
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', coords.x);
            circle.setAttribute('cy', coords.y);
            circle.setAttribute('r', '6');
            circle.setAttribute('fill', 'white');
            circle.setAttribute('stroke', '#333');
            circle.setAttribute('stroke-width', '2');
            svg.appendChild(circle);
        });
    }

    drawLightTramStops(svg) {
        // Draw only major tram stops (~50 instead of 500)
        const tramStops = this.gtfsData.stops.filter(stop => 
            stop.zone_id === 'P' && stop.location_type === '0' && 
            (this.isMajorTramStop(stop.stop_name) ||
             stop.stop_name.includes('náměstí') ||
             stop.stop_name.includes('nádraží'))
        ).slice(0, 50);
        
        console.log('Drawing light tram stops:', tramStops.length);
        
        tramStops.forEach(stop => {
            const coords = this.latLonToXY(parseFloat(stop.stop_lat), parseFloat(stop.stop_lon));
            
            if (isNaN(coords.x) || isNaN(coords.y)) return;
            
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', coords.x - 2);
            rect.setAttribute('y', coords.y - 2);
            rect.setAttribute('width', '4');
            rect.setAttribute('height', '4');
            rect.setAttribute('fill', 'white');
            rect.setAttribute('stroke', '#7A0603');
            rect.setAttribute('stroke-width', '1');
            svg.appendChild(rect);
        });
    }

    drawLightBusStops(svg) {
        // Draw only major bus stops (~100 instead of 800)
        const busStops = this.gtfsData.stops.filter(stop => 
            stop.zone_id === 'P' && stop.location_type === '0' && 
            (this.isMajorBusStop(stop.stop_name) ||
             stop.stop_name.includes('nádraží') ||
             stop.stop_name.includes('terminál') ||
             stop.stop_name.includes('letiště') ||
             stop.stop_name.includes('náměstí'))
        ).slice(0, 100);
        
        console.log('Drawing light bus stops:', busStops.length);
        
        busStops.forEach(stop => {
            const coords = this.latLonToXY(parseFloat(stop.stop_lat), parseFloat(stop.stop_lon));
            
            if (isNaN(coords.x) || isNaN(coords.y)) return;
            
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', coords.x);
            circle.setAttribute('cy', coords.y);
            circle.setAttribute('r', '2');
            circle.setAttribute('fill', 'white');
            circle.setAttribute('stroke', '#007DA8');
            circle.setAttribute('stroke-width', '1');
            svg.appendChild(circle);
        });
    }

    isMajorStation(name) {
        const majorStations = [
            'Muzeum', 'Hlavní nádraží', 'Náměstí Míru', 'Můstek', 'Staroměstská',
            'Malostranská', 'Hradčanská', 'Dejvická', 'Náměstí republiky',
            'Florenc', 'Karlovo náměstí', 'Národní třída', 'Anděl'
        ];
        return majorStations.some(station => name.includes(station));
    }

    isMajorTramStop(name) {
        const majorTramStops = [
            'náměstí Míru', 'Národní divadlo', 'Karlovo náměstí', 'Náměstí republiky',
            'Malostranské náměstí', 'Hradčanská', 'Anděl', 'Smíchovské nádraží'
        ];
        return majorTramStops.some(stop => name.includes(stop));
    }

    isMajorBusStop(name) {
        const majorBusStops = [
            'Roztyly', 'Černý Most', 'Zličín', 'Letňany', 'Háje', 'Nové Butovice',
            'Smíchovské nádraží', 'Florenc', 'Na Knížecí'
        ];
        return majorBusStops.some(stop => name.includes(stop));
    }

    latLonToXY(lat, lon) {
        const x = ((lon - this.mapBounds.minLon) / (this.mapBounds.maxLon - this.mapBounds.minLon)) * this.mapWidth;
        const y = this.mapHeight - ((lat - this.mapBounds.minLat) / (this.mapBounds.maxLat - this.mapBounds.minLat)) * this.mapHeight;
        return { x, y };
    }

    addSimpleLegend(svg) {
        const legend = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        legend.setAttribute('class', 'map-legend');
        legend.setAttribute('transform', 'translate(20, 20)');
        
        // Legend background
        const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bg.setAttribute('width', '200');
        bg.setAttribute('height', '120');
        bg.setAttribute('fill', 'white');
        bg.setAttribute('stroke', '#ccc');
        bg.setAttribute('stroke-width', '1');
        bg.setAttribute('rx', '5');
        bg.setAttribute('opacity', '0.9');
        legend.appendChild(bg);
        
        // Legend title
        const title = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        title.setAttribute('x', '10');
        title.setAttribute('y', '15');
        title.setAttribute('font-family', 'Arial, sans-serif');
        title.setAttribute('font-size', '12');
        title.setAttribute('font-weight', 'bold');
        title.textContent = 'Prague Transit (Light)';
        legend.appendChild(title);
        
        // Legend items (simplified)
        const items = [
            { name: 'Metro Lines', color: '#000000', y: 35, width: 6 },
            { name: 'Tram Lines', color: '#7A0603', y: 55, width: 3 },
            { name: 'Major Bus Routes', color: '#007DA8', y: 75, width: 2 }
        ];
        
        items.forEach(item => {
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', '10');
            line.setAttribute('y1', item.y);
            line.setAttribute('x2', '30');
            line.setAttribute('y2', item.y);
            line.setAttribute('stroke', item.color);
            line.setAttribute('stroke-width', item.width);
            legend.appendChild(line);
            
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', '40');
            text.setAttribute('y', item.y + 4);
            text.setAttribute('font-family', 'Arial, sans-serif');
            text.setAttribute('font-size', '10');
            text.setAttribute('fill', '#333');
            text.textContent = item.name;
            legend.appendChild(text);
        });
        
        svg.appendChild(legend);
    }
}

// Export for use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = LightRealisticPragueMap;
}