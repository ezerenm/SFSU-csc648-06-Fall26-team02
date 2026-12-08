'use client';
// file runs in browser

// IMPORTS --------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
// react tools

import * as THREE from 'three';
// three.js library

import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
// lets the users mouse spin and zoom in the camera

import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
// draws the HTML on the 3d view

import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// loads the .glb files (the scaniverse scans)

import { buildGraph } from './drawGraph';
// makes the dots, lines, and labels

import { buildRoute } from './drawRoute';
import { buildTrail } from './drawTrail';
import type { Xz } from '@/lib/spatial/liveRoute';
// makes the route tubes

import { buildCaptureRing, buildPhoneDots, ringPulse } from './drawPhones';
// making the phone ball and facing lines

import type { PhoneDot } from '@/lib/spatial/phoneDots';
// one dot for each phone

import type { Destination, GraphNode, PathSegment, RouteStep } from '@/lib/spatial/contracts';
// the real API data types (what /api/graph and /api/route send back)

import type { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
// splat types only

export type ModelStatus = 'none' | 'loading' | 'ready' | 'error';
// lets the control panel say if the scan is still loading or failed

const NO_PHONE_DOTS: PhoneDot[] = [];
// a shared empty list for when no phones are passed in

const NO_ROUTE_STEPS: RouteStep[] = [];
const NO_TRAIL: Xz[] = [];
// one shared empty route if no robot route is passed in

const ROBOT_ROUTE_COLOR = 'orange';
// the same orange as the robot route on the 2d map


// ---------------------------------------------------------------------------

// SCENE PROPS ---------------------------------------------------------------

type SceneViewerProps = {
    // list of all things that this viewer needs
    
    modelUrl: string | null;
    // .glb
    // if there is no model, a grid floor appears

    splatUrl?: string | null;
    // loads and replaces .glb
    // if load fails, .glb shows

    floorY: number;
    // height of the scanned floor in the VPS frame (meters)
    // the graph is drawn on this height

    onModelStatus?: (status: ModelStatus) => void;
    // tells the parent when the scan starts loading, finishes, or fails

    nodes: GraphNode[];
    // all the dots to be drawn

    segments: PathSegment[];
    // all the lines (hallways) to be drawn

    destinations: Destination[];
    // graph labels or the places that get a special name like Room 102 or Resume Room

    routeSteps: RouteStep[];
    // the route to be highlighted
    // empty list = no routes found yet

    routeColor: string;
    // the color of the route tubes

    phoneDots?: PhoneDot[];
    // live phones to draw

    robotRouteSteps?: RouteStep[];
    // simulated robors route from /live

    capturingDeviceId?: string | null;
    // R12.3

    trailPoints?: Xz[];
    // M5 the robot phone's saved samples during the run


};

// ---------------------------------------------------------------------------

// VIEWER --------------------------------------------------------------------


export default function SceneViewer({ modelUrl, splatUrl = null, floorY, onModelStatus, nodes, segments, destinations, routeSteps, routeColor, phoneDots = NO_PHONE_DOTS, robotRouteSteps = NO_ROUTE_STEPS, capturingDeviceId = null, trailPoints = NO_TRAIL }: SceneViewerProps) {
    // The 3d viewer
    // React will run this 

    // Memory -----------------------------------------

    const containerRef = useRef<HTMLDivElement>(null);
    // <div> to hold the 3d view

    const sceneRef = useRef<THREE.Scene | null>(null);
    // the 3d scene

    const [sceneVersion, setSceneVersion] = useState(0);
    // increments each time a new scene is created

    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    // kept so the camera can be pointed at the graph once it loads

    const captureRingRef = useRef<THREE.Mesh | null>(null);
    // the current capture ring

    const statusRef = useRef(onModelStatus);
    useEffect(() => { statusRef.current = onModelStatus; }, [onModelStatus]);
    // newest callback without rebuilding the 3d world

    // ------------------------------------------------

    // 3D WORLD CREATION ------------------------------


    useEffect(() => {
        // building the 3d scene

         const container = containerRef.current;
         // taking the <div> from the memory

         if (container === null) return;
         // checking if the <div> is there, if the <div> isn't, stop

         // 3D SCENE ------------------------------

         const scene = new THREE.Scene();
         // the 3d world

         scene.background = new THREE.Color('black');
         // black background

         sceneRef.current = scene;

         // ---------------------------------------

         // CAMERA --------------------------------
         
         const camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 1000);

         camera.position.set(6, 12, 10);
         // setting the view camera somewhere high and at a angle to the side
         // the framing effect below moves it over the real graph

         cameraRef.current = camera;

         // ---------------------------------------

         // 3D view drawer ------------------------
         // draws what the camera sees

         const renderer = new THREE.WebGLRenderer({ antialias: true });
         // antialias provides smooth edges

         renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
         // sharp on phones / retina, capped so it stays fast

         renderer.setSize(container.clientWidth, container.clientHeight);
         // matching the div

         container.appendChild(renderer.domElement);
         // putting the canvas into the div

         // ---------------------------------------

         // 3D view name tag drawer ---------------

         const labelRenderer = new CSS2DRenderer();
         
         labelRenderer.setSize(container.clientWidth, container.clientHeight);
         
         labelRenderer.domElement.style.position = 'absolute';

         labelRenderer.domElement.style.top = '0';

         labelRenderer.domElement.style.pointerEvents = 'none';

         container.appendChild(labelRenderer.domElement);
         // 3D view drawer ------------------------

         // MOUSE CONTROLS ------------------------

         const controls = new OrbitControls(camera, renderer.domElement);
         // lets the user scroll to zoom, spin the view. Moves the camera.

         controlsRef.current = controls;
         // the framing effect below sets the point the camera spins around
         // ---------------------------------------

         // LIGHTS --------------------------------

         scene.add(new THREE.AmbientLight('white', 1.5));
         // adding light everywhere so it isn't dark

         scene.add(new THREE.DirectionalLight('white', 1));
         // adding light to come from one direction to add shadows and shading to the model

         // ---------------------------------------

         // FLOOR ---------------------------------

         let disposed = false;
         // true once the viewer leaves the page, so a late scan isn't added

         let model: THREE.Object3D | null = null;
         // the loaded scan, kept so its memory can be freed

         if (modelUrl === null) {
            // if no model file is given, show a grid floor instead

            const grid = new THREE.GridHelper(40, 40, 'gray', '#333');
            // 40 x 40 meters, 1 meter squares

            grid.position.y = floorY;
            // on the floor height

            scene.add(grid);
            statusRef.current?.('none');

         } else {
            // there is a model file, so we load it

            statusRef.current?.('loading');

            new GLTFLoader().load(
                // loading the .glb file

                modelUrl,

                (gltf) => {
                    // the scan is in the same VPS frame as the graph, so no moving or scaling

                    if (disposed) { disposeObject(gltf.scene); return; }
                    // viewer was closed while loading

                    model = gltf.scene;
                    scene.add(model);

                    if (splatReady) model.visible = false;
                    // the splat finished first
                    // keep mesh hidden

                    statusRef.current?.('ready');
                },

                undefined, 
                
                (error) => {
                    console.error('Model could not be loaded:', error);
                    // print error if loading fails

                    if (!disposed) statusRef.current?.('error');
                }
            );
         }

         // SPLAT -------------------------------------------------------------

         let sparkRenderer: SparkRenderer | null = null;
         // spark helper
         // draws the splats with renderer

         let splat: SplatMesh | null = null;
         // the loaded splat

         let splatReady = false;
         // true when splat is on screen

         async function loadSplat(url: string) {
            // loads spark and the splat
            // hides mesh when splat is finally ready

            try {

                const sparkLibrary = await import('@sparkjsdev/spark');
                // loads spark only in the browser

                if (disposed) return;
                // if viewer was closed when spark was loading

                sparkRenderer = new sparkLibrary.SparkRenderer({ renderer });
                scene.add(sparkRenderer);
                // spark draws the splat with our renderer

                splat = new sparkLibrary.SplatMesh({ url: url });
                scene.add(splat);
                // downloading the .spz file

                await splat.initialized;
                // waits until the splat is downloaded

                if (disposed) return;
                // if viewer was closed while splat was loading

                splatReady = true;

                renderer.setPixelRatio(1);
                // drawing splat on normal resolution

                if (model !== null) model.visible = false;
                // hide the mesh
                // splat shows the same room

            } catch (error) {

                console.error('Splat could not be loaded, keeping mesh:', error);
                // .glb stays on screen

                if (splat !== null) {

                    scene.remove(splat);
                    splat.dispose();
                    splat = null;


                }
                // cleaning up the broken splat

            }
         }

         if (splatUrl !== null) {

            void loadSplat(splatUrl);
            // void means start loading

         }

         // SPLAT end ---------------------------------------------------------

         // ---------------------------------------

         setSceneVersion((version) => version + 1);
         // add 1 to the count
         // alerts that the scene is built and routes/dots can be added now

         // ANIMATION -----------------------------
         
         let frameId = 0;
         // holds ID number the browser assigns the animation
         // we can use this ID number to stop the loop

         function animate() {
            // makes one still of the 3D scene and repeats 60 times a second

            frameId = requestAnimationFrame(animate);
            // call animate again right before remaking the screen
            // gives us ID number we can save and use to cancel 

            controls.update();
            // match camera to users draggin / scrolling

            const captureRing = captureRingRef.current;
            // the ring
            // if a run is on

            if (captureRing !== null) {

                const pulse = ringPulse(performance.now());
                // millisends since the page opened

                captureRing.scale.set(pulse.scale, pulse.scale, pulse.scale);
                // growing it

                (captureRing.material as THREE.MeshBasicMaterial).opacity = pulse.opacity;
                // fade it
            }
            
            renderer.render(scene, camera);
            // takes 3D scene and remakes what the camera is currently seeing onto the screen

            labelRenderer.render(scene, camera);
            // does the same. but for HTML name tags of the dots
            // tag sticks to the dots

         }

         animate();
         // trigger animate

         // ---------------------------------------

         // WINDOW SIZING -------------------------

         function doResize() {
            // function triggers when the browser window changes size

            if (container === null) return;
            // checks to make sure there is a 3d picture before measuring
            // skip if theres nothing to measure

            camera.aspect = container.clientWidth / container.clientHeight;
            // aspect = width/height 
            // alerts camera about the new screen shape

            camera.updateProjectionMatrix();
            // redo math with the new screen shape

            renderer.setSize(container.clientWidth, container.clientHeight);
            // resizes the 3d view to the new width and height

            labelRenderer.setSize(container.clientWidth, container.clientHeight);
            // resizes the nametags as well

         }

         window.addEventListener('resize', doResize);
         // tells browser to run doResize everytime the screen changes shape

         // ---------------------------------------

         // CLEAN UP ------------------------------

         return () => {
            // wipes everything when viewer leaves the page

            cancelAnimationFrame(frameId);
            // stops the animation with the ID number saved

            window.removeEventListener('resize', doResize);
            // stops listening for window shape changes

            controls.dispose();
            // shuts off mouse controls

            renderer.dispose();
            // frees memory

            container.removeChild(renderer.domElement);
            // takes 3d canvas out of the container

            container.removeChild(labelRenderer.domElement);
            // takes nametags out of the box

            disposed = true;

            if (model !== null) disposeObject(model);
            // frees the scan's meshes and textures from the GPU

            if (splat !== null) splat.dispose();
            if (sparkRenderer !== null) sparkRenderer.dispose();
            // frees splat memory

            sceneRef.current = null;
            cameraRef.current = null;
            controlsRef.current = null;
            // clears all memory of the 3d world

         };

         // ---------------------------------------
    }, [modelUrl, splatUrl, floorY]);

    // DRAWING THE GRAPH --------------------------

    useEffect(() => {
        // run after world is created

        const scene = sceneRef.current;
        // taking the current 3d world from memory

        if (scene === null) return;
        // if there is no 3d world, then stop

        const graph = buildGraph(nodes, segments, destinations, floorY);
        // drawGraph.ts builds the spheres, lines, name tags

        scene.add(graph);
        // add to 3d world

        return () => {
            // clean up

            scene.remove(graph);
            
            graph.traverse((child) => {

                if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
                    child.geometry.dispose();
                    (child.material as THREE.Material).dispose();
                }
                // if its a sphere or line, free its memory

                if ('element' in child && child.element instanceof HTMLElement) child.element.remove();
                // if its a name tag, remove HTML <div>
            });
        };

    }, [nodes, segments, destinations, floorY, sceneVersion]);
    // run again when the dots, lines, or destinations update
    // run again when theres a new sceneVersion

    // -----------------------------------------

    // POINTING THE CAMERA AT THE GRAPH --------

    useEffect(() => {
        // runs when the graph loads

        const camera = cameraRef.current;
        const controls = controlsRef.current;

        if (camera === null || controls === null || nodes.length === 0) return;

        const xs = nodes.map((node) => node.position.x_m);
        const zs = nodes.map((node) => node.position.z_m);

        const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
        const centerZ = (Math.min(...zs) + Math.max(...zs)) / 2;
        // middle of the graph

        const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 4);
        // how big the graph is (at least 4 m so tiny graphs aren't too close)

        const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
        const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
        // the camera sees less side to side on a tall phone screen

        const distance = (size * 0.75) / Math.tan(Math.min(halfV, halfH));
        // far enough back that the whole graph (plus some room) fits on screen

        const direction = new THREE.Vector3(0.25, 1, 0.7).normalize();
        // high up and a little to the side, looking down at the room

        controls.target.set(centerX, floorY, centerZ);
        camera.position.set(centerX, floorY, centerZ).addScaledVector(direction, distance);

        controls.update();

    }, [nodes, floorY, sceneVersion]);

    // -----------------------------------------

    // DRAWING THE ROUTES ----------------------

    useEffect(() => {
        // runs when a new route is chosen 
        // runs if the route color changes

        const scene = sceneRef.current;
        // take the current 3d world

        if (scene === null || routeSteps.length === 0) return;
        // if there is no 3d wolrd or route picked, skip since theres nothing to draw

        const route = buildRoute(routeSteps, segments, routeColor, floorY);
        // drawRoute.ts builds the tube for the route

        if (route === null) return;
        // stop if buildRoute returned nothing

        scene.add(route);
        // add the tube to the 3d world

        return () => {
            // clean up

            scene.remove(route);
            // take the old tube out of the 3d world

            route.geometry.dispose();
            (route.material as THREE.Material).dispose();
            // free the shape memory

        };
    }, [routeSteps, segments, routeColor, floorY, sceneVersion]);
    // run again when the route, path, color, or world updates

    // -----------------------------------------

    // DRAWING THE PHONES -------------

    useEffect(() => {
        // the runs when the phones move or fade or show up

        const scene = sceneRef.current;
        // taking the current 3d world

        if (scene === null || phoneDots.length === 0) return;
        // no world or no phones
        // nothing to draw

        const phoneGroup = buildPhoneDots(phoneDots, floorY);
        // drawPhones.ts builds a ball and facing line for each phone

        scene.add(phoneGroup);
        // adding them to the 3d world

        return () => {
            // cleaning up before the next draw

            scene.remove(phoneGroup);
            // take the old balls out

            phoneGroup.traverse((child) => {

                if (child instanceof THREE.Mesh || child instanceof THREE.Line) {

                    child.geometry.dispose();
                    (child.material as THREE.Material).dispose();

                }
                // freeing each ball and lines memory

            });
        };

    }, [phoneDots, floorY, sceneVersion]);

    // DRAWING THE PHONES end ---------

    useEffect(() => {
        // runs when the robot route changes

        const scene = sceneRef.current;
        // take the current 3d world

        if (scene === null || robotRouteSteps.length === 0) return;
        // no world or no robot route
        // so don't draw anything

        const robotRoute = buildRoute(robotRouteSteps, segments, ROBOT_ROUTE_COLOR, floorY);
        // the same tube builder, but orange

        if (robotRoute === null) return;
        // buildRoute returns null if there are fewer than 2 points

        scene.add(robotRoute);
        // adding the orange tube to the 3d world

        return () => {
            // clean up before the next draw

            scene.remove(robotRoute);
            robotRoute.geometry.dispose();
            (robotRoute.material as THREE.Material).dispose();
            // free memory

        };

    }, [robotRouteSteps, segments, floorY, sceneVersion]);

    // DRAWING THE ROBOT TRAIL ------------------------------------------------

    useEffect(() => {
        // M5 runs when a new sample is saved for the robot phone

        const scene = sceneRef.current;
        if (scene === null || trailPoints.length === 0) return;

        const trail = buildTrail(trailPoints, floorY);
        if (trail === null) return;
        scene.add(trail);

        return () => {
            scene.remove(trail);
            trail.traverse((child) => {
                if (child instanceof THREE.Points || child instanceof THREE.Line) {
                    child.geometry.dispose();
                    (child.material as THREE.Material).dispose();
                }
            });
        };

    }, [trailPoints, floorY, sceneVersion]);

    // DRAWING THE ROBOT TRAIL end --------------------------------------------

    // DRAWING CAPTURE RING ---------------------------------------------------

    useEffect(() => {
        // runs when a run starts or stops, or when the capturing phone moves

        const scene = sceneRef.current
        // taking the current 3d world

        if (scene === null || capturingDeviceId === null) return;
        // if there is no world or run
        // don't draw a ring

        let capturingDot: PhoneDot | null = null;
        // the dot of the phone that is capturing

        for (const dot of phoneDots) {

            if (dot.deviceId === capturingDeviceId) {

                capturingDot = dot;
            
            }
            // found the phone that is capturing

        }

        if (capturingDot === null) return;
        // the capturing phone has no position yet, so theres nothing to draw under it

        const ring = buildCaptureRing(capturingDot, floorY);
        // drawPhones.ts builds the flat ring

        scene.add(ring);
        // add it ot the 3d world

        captureRingRef.current = ring;
        // let the animation loop find it so it can pulse

        return () => {
            // clean when the run stops or the phone moves

            scene.remove(ring);

            ring.geometry.dispose();
            (ring.material as THREE.Material).dispose();
            // take it out and then free the memory

            captureRingRef.current = null;
            // the animation loop stops pulsing it

        };

    }, [capturingDeviceId, phoneDots, floorY, sceneVersion]);
    // run again when the run starts or stops
    // or if the phones move
    // or if the world is rebuilt

    // DRAWING CAPTURE RING end -----------------------------------------------

    return <div ref={containerRef} className="relative h-full w-full" />;
    // the <div> containerRef points to

}

// HELPERS -------------------------------------------------------------------

function disposeObject(root: THREE.Object3D) {
    // frees the GPU memory of a loaded model (meshes, materials, textures)

    root.traverse((child) => {

        if (!(child instanceof THREE.Mesh)) return;

        child.geometry.dispose();

        const materials: THREE.Material[] = Array.isArray(child.material) ? child.material : [child.material];

        for (const material of materials) {
            for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
            material.dispose();
        }
    });
}
