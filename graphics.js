/**
 * 3D Solar Orrery: Graphics Pipeline Demo
 * Objects Included: Sun (Star), Earth (Planet), Luna (Moon)
 */

const canvas = document.getElementById('pipelineCanvas');
const ctx = canvas.getContext('2d');
const speedCtrl = document.getElementById('speedCtrl');

// Global Animation State
let angle = 0;
let speedModifier = 1;

speedCtrl.addEventListener('input', (e) => {
    speedModifier = parseFloat(e.target.value);
});

// STAGE 1: THE APPLICATION STAGE

// Custom 3D Point Class
class Point3D {
    constructor(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
    }
}

// Generate a 3D Sphere mesh (Vertices only for Canvas rendering)
function createSphereVertices(radius, segments) {
    const vertices = [];
    for (let i = 0; i <= segments; i++) {
        let lat = Math.PI * (i / segments) - Math.PI / 2; // Latitude
        for (let j = 0; j <= segments; j++) {
            let lon = 2 * Math.PI * (j / segments); // Longitude
            
            let x = radius * Math.cos(lat) * Math.cos(lon);
            let y = radius * Math.sin(lat);
            let z = radius * Math.cos(lat) * Math.sin(lon);
            
            vertices.push(new Point3D(x, y, z));
        }
    }
    return vertices;
}

// Instantiate the distinct 3D Objects in Model Space
const sunModel = createSphereVertices(45, 12);
const planetModel = createSphereVertices(20, 10);
const moonModel = createSphereVertices(8, 6);

// Main Animation/Simulation Loop (Application Control)
function updateApplication() {
    // Progress animation state based on time and user control input
    angle += 0.01 * speedModifier;

    // Clear screen for the next frame render
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Proceed into the pipeline execution
    renderPipeline();

    requestAnimationFrame(updateApplication);
}


// STAGE 2: THE GEOMETRY STAGE
// 3D Y-Axis Rotation Transformation
function rotateY(point, rad) {
    let cos = Math.cos(rad);
    let sin = Math.sin(rad);
    return new Point3D(
        point.x * cos - point.z * sin,
        point.y,
        point.x * sin + point.z * cos
    );
}

// Perspective Projection Matrix / Formula
function project3DTo2D(point, viewDistance, screenWidth, screenHeight) {
    // Simple Perspective Projection Calculation
    // Distance factor (Z-depth adjustment to prevent division by zero)
    let distanceFactor = viewDistance / (viewDistance + point.z); 
    
    // Projecting to 2D Screen Space & centering origin (0,0) to center of canvas
    let screenX = point.x * distanceFactor + screenWidth / 2;
    let screenY = point.y * distanceFactor + screenHeight / 2;
    
    return { x: screenX, y: screenY, depth: point.z };
}

function renderPipeline() {
    const viewDistance = 400;

    //  OBJECT 1: THE SUN (Center of World Space) 
    let sunTransformed = sunModel.map(vertex => {
        // Model -> World -> View (Slow spin on its axis)
        return rotateY(vertex, angle * 0.5);
    });
    // Project transformed vertices to Screen Space
    let sunProjected = sunTransformed.map(v => project3DTo2D(v, viewDistance, canvas.width, canvas.height));


    //  OBJECT 2: THE PLANET (Orbiting Sun) 
    // Calculate World Position using Orbit math
    let planetOrbitRadius = 180;
    let planetWorldX = planetOrbitRadius * Math.cos(angle);
    let planetWorldZ = planetOrbitRadius * Math.sin(angle);

    let planetTransformed = planetModel.map(vertex => {
        // Local rotation (Spin on its axis)
        let localRotated = rotateY(vertex, angle * 2);
        // Translation to World Space Coordinates
        return new Point3D(
            localRotated.x + planetWorldX,
            localRotated.y + (Math.sin(angle) * 30), // Adds a slight orbital inclination tilt
            localRotated.z + planetWorldZ
        );
    });
    let planetProjected = planetTransformed.map(v => project3DTo2D(v, viewDistance, canvas.width, canvas.height));


    //  OBJECT 3: THE MOON (Orbiting Planet) 
    let moonOrbitRadius = 45;
    let moonWorldX = planetWorldX + moonOrbitRadius * Math.cos(angle * 4);
    let moonWorldZ = planetWorldZ + moonOrbitRadius * Math.sin(angle * 4);

    let moonTransformed = moonModel.map(vertex => {
        return new Point3D(
            vertex.x + moonWorldX,
            vertex.y + (Math.sin(angle * 4) * 10),
            vertex.z + moonWorldZ
        );
    });
    let moonProjected = moonTransformed.map(v => project3DTo2D(v, viewDistance, canvas.width, canvas.height));

    // Pass the projected 2D data down to the Rasterization Stage
    // To handle depth buffering manually, we calculate average depths
    let sunAvgDepth = sunTransformed.reduce((sum, v) => sum + v.z, 0) / sunTransformed.length;
    let planetAvgDepth = planetTransformed.reduce((sum, v) => sum + v.z, 0) / planetTransformed.length;
    let moonAvgDepth = moonTransformed.reduce((sum, v) => sum + v.z, 0) / moonTransformed.length;

    // Sort objects by depth (Painter's Algorithm) to render back-to-front accurately
    const renderQueue = [
        { points: sunProjected, color: 'rgba(255, 180, 50, ', depth: sunAvgDepth, size: 2 },
        { points: planetProjected, color: 'rgba(60, 130, 240, ', depth: planetAvgDepth, size: 1.5 },
        { points: moonProjected, color: 'rgba(180, 180, 180, ', depth: moonAvgDepth, size: 1 }
    ];

    renderQueue.sort((a, b) => b.depth - a.depth);

    // Call Rasterization for each object in sorted order
    renderQueue.forEach(obj => {
        rasterizeObject(obj.points, obj.color, obj.size);
    });
}


// STAGE 3: THE RASTERIZATION STAGE

function rasterizeObject(projectedPoints, colorString, pointSize) {
    // Iterating over discrete 2D mathematical coordinate entries
    for (let i = 0; i < projectedPoints.length; i++) {
        let p = projectedPoints[i];

        // Frustum Culling / Clipping check: Don't rasterize if out of visible bounds
        if (p.x < 0 || p.x > canvas.width || p.y < 0 || p.y > canvas.height) continue;

        // Dynamic shading calculation simulating a simple light engine based on depth
        let alpha = 1.0 - (p.depth + 200) / 600; 
        alpha = Math.max(0.1, Math.min(1.0, alpha)); // Clamp color values between 0.1 and 1.0

        // Device Coordinates Grid Rasterizing: Painting pixels onto the canvas buffer
        ctx.fillStyle = `${colorString}${alpha})`;
        
        // Rasterizing geometric vertices into tiny square pixel fragments
        ctx.fillRect(p.x - pointSize/2, p.y - pointSize/2, pointSize, pointSize);
    }
}

// Start the Application
updateApplication();