import type { DirectionType } from '@/primitives/Direction';

export type Colour = 'RED' | 'BLUE' | 'GREY' | 'NONE';

export type Vec2 = [number, number];

interface BaseOp {
    id?: string | number;
}

export interface SurfaceOp extends BaseOp {
    type: "surface";
    op_name?: string;
    size: Vec2;
    location: Vec2;
    startHeight: number;
    colour: Colour;
}

export interface SemisurfaceOp {
    type: "semisurface";
    op_name?: string;
    blockId: string;
    surfaces: string[];
    colour: 'BLUE' | 'RED';
}

export interface CorrelationOp extends Omit<SemisurfaceOp, 'type'> {
    type: "correlation";
}

export type Sides = { '+X': boolean; '-X': boolean; '+Y': boolean; '-Y': boolean };

export interface SideOp extends BaseOp {
    type: "side";
    id: string;
    op_name: string;
    sides: Sides;
    fromSurfaceId: string;
    toSurfaceId: string;
    colourScheme: [Colour, Colour];
}

export interface ResizeOp extends BaseOp {
    type: "resize";
    op_name?: string;
    fromSurfaceId: string | number;
    toSurfaceId: string | number;
}

export interface StepOp extends BaseOp {
    type: "step";
    op_name?: string;
    sides?: Sides;
    fromSurfaceId: string | number;
    toSurfaceId: string | number;
    colourScheme: Colour[];
}

export interface RotateOp extends BaseOp {
    type: "rotate";
    op_name?: string;
    sides?: Sides;
    fromSurfaceId: string | number;
    toSurfaceId: string | number;
    colourScheme: Colour[];
}

export type Op = SurfaceOp | SemisurfaceOp | CorrelationOp | SideOp | ResizeOp | StepOp | RotateOp;

export interface RenderData {
    type?: "spacetime";
    orientation?: "vertical" | "horizontal";
    ops: Op[];
    removeSurfaceFromAxis?: DirectionType;
}
