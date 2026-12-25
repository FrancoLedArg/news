"use client";

import { MinusSignIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Image from "next/image";
import { useId, useRef } from "react";
import { useController, useFormContext } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import type { PhotoValues, Size } from "@/lib/validation/images";

import { clamp, cropBox } from "../_utils/cropBox";

import { PhotoStage } from "./PhotoStage";

const maxZoom = 3;
const zoomStep = 0.25;

// The frame stays still and the photo moves under it; what is cut off is under a haze.
export function PhotoCropper({
  photo,
  shape,
  disabled,
}: {
  photo: Size & { url: string };
  shape: Size;
  // Holds the photo still. The sliders stay on, or whoever sent the form from one would lose the focus.
  disabled: boolean;
}) {
  const zoomId = useId();
  const { control } = useFormContext<PhotoValues>();
  const {
    field: { value: view, onChange: setView },
  } = useController({ control, name: "view" });
  const across = useRef<HTMLInputElement>(null);
  const down = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const grabbedAt = useRef({ pointerX: 0, pointerY: 0, left: 0, top: 0 });

  const box = cropBox(photo, shape, view);
  const roomX = photo.width - box.width;
  const roomY = photo.height - box.height;
  const rightward = roomX < 1 ? 50 : Math.round(100 - (box.left / roomX) * 100);
  const upward = roomY < 1 ? 50 : Math.round((box.top / roomY) * 100);

  function moveTo(left: number, top: number) {
    if (disabled) return;
    setView({
      ...view,
      x: (clamp(left, 0, roomX) + box.width / 2) / photo.width,
      y: (clamp(top, 0, roomY) + box.height / 2) / photo.height,
    });
  }

  function zoomTo(zoom: number) {
    if (disabled) return;
    setView({ ...view, zoom: clamp(zoom, 1, maxZoom) });
  }

  return (
    <>
      <PhotoStage
        shape={shape}
        className={cn(
          "touch-pinch-zoom outline-offset-2 outline-ring select-none has-focus-visible:outline-2",
          !disabled && "cursor-grab active:cursor-grabbing",
        )}
        onMouseDown={(event) => {
          // So the arrows go on from the mouse, with no ring until the keyboard is used to get here.
          event.preventDefault();
          (roomX < 1 ? down : across).current?.focus({
            preventScroll: true,
            focusVisible: false,
          });
        }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          grabbedAt.current = {
            pointerX: event.clientX,
            pointerY: event.clientY,
            left: box.left,
            top: box.top,
          };
        }}
        onPointerMove={(event) => {
          if (!frame.current) return;
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const { pointerX, pointerY, left, top } = grabbedAt.current;
          const scale = box.width / frame.current.clientWidth;
          moveTo(
            left - (event.clientX - pointerX) * scale,
            top - (event.clientY - pointerY) * scale,
          );
        }}
      >
        <div ref={frame} className="absolute inset-0">
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{
              width: `${(photo.width / box.width) * 100}%`,
              height: `${(photo.height / box.height) * 100}%`,
              transform: `translate(${(-box.left / photo.width) * 100}%, ${(-box.top / photo.height) * 100}%)`,
            }}
          >
            <Image src={photo.url} alt="" fill draggable={false} />
          </div>
          <div className="absolute inset-0 rounded-sm shadow-[0_0_0_9999px_rgb(255_255_255/0.6)] dark:shadow-[0_0_0_9999px_rgb(0_0_0/0.6)]" />
        </div>
        {/* The keyboard's way to move the photo: each arrow takes it to its own side. */}
        <input
          ref={across}
          type="range"
          aria-label="Posición horizontal"
          aria-valuetext={`${rightward} % hacia la derecha`}
          aria-disabled={disabled}
          className="sr-only"
          disabled={roomX < 1}
          value={rightward}
          onChange={(event) =>
            moveTo((1 - event.target.valueAsNumber / 100) * roomX, box.top)
          }
        />
        <input
          ref={down}
          type="range"
          aria-label="Posición vertical"
          aria-valuetext={`${upward} % hacia arriba`}
          aria-disabled={disabled}
          aria-orientation="vertical"
          className="sr-only"
          disabled={roomY < 1}
          value={upward}
          onChange={(event) =>
            moveTo(box.left, (event.target.valueAsNumber / 100) * roomY)
          }
        />
      </PhotoStage>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Alejar"
          focusableWhenDisabled
          disabled={disabled || view.zoom <= 1}
          onClick={() => zoomTo(view.zoom - zoomStep)}
        >
          <HugeiconsIcon icon={MinusSignIcon} strokeWidth={2} />
        </Button>
        <span id={zoomId} className="sr-only">
          Zoom
        </span>
        <Slider
          aria-labelledby={zoomId}
          aria-disabled={disabled}
          className="data-horizontal:w-24 data-horizontal:shrink-0 data-horizontal:sm:w-40"
          min={1}
          max={maxZoom}
          step={0.05}
          largeStep={zoomStep}
          format={{ style: "percent" }}
          locale="es-AR"
          value={[view.zoom]}
          onValueChange={(value) => {
            const [zoom] = [value].flat();
            if (zoom) zoomTo(zoom);
          }}
        />
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Acercar"
          focusableWhenDisabled
          disabled={disabled || view.zoom >= maxZoom}
          onClick={() => zoomTo(view.zoom + zoomStep)}
        >
          <HugeiconsIcon icon={PlusSignIcon} strokeWidth={2} />
        </Button>
        <p className="ms-1 type-body-sm text-muted-foreground">
          Arrastre la foto para elegir qué queda
        </p>
      </div>
    </>
  );
}
