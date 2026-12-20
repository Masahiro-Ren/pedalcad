# Optimizing existing pedalboard routes

**PedalCAD · Board editor · v0.4 series**

[Open the example](../examples/loop-routing.pedalcad) · [See the comparison dialog](../assets/loop-optimization.png) · [Back to the README](../README.md#how-route-optimization-works)

## 1. Why a shorter cable can enclose a larger loop

A player has already placed a switcher, two pedals and a power supply. The signal leaves Send 2, passes through Echo and Room and comes back to Return 2. Room is shallower than Echo. A return cable that runs below both pedals leaves a large gap under Room. The player can lift the first half of that run and step down at Echo. The drops split up the same total vertical distance, so this change can save area without saving any cable.

![Four plans for Loop 2 at the same scale. Bending the return under Room and Echo reduces the shaded area.](loop-2.svg)

*Figure 1. Top view of the left side of the example board. Solid lines are audio cables, dashed lines join the corresponding jacks within a device, and the shading shows the projected polygon. Power cables are hidden in this figure but participate in clearance and parallel-run checks. Only the second pair of switcher jacks is shown.*

The editor tries local changes to existing paths. It shows a preview and lets the musician accept every change together or discard the result. Devices, logical connections, assigned ports and slack stay fixed. Nothing here places pedals or connects an unrouted pair.

The central trade-off is measurable. In this example, shortening the cables alone can increase the projected area by 9.50 cm². Scoring area selects a different route of exactly the same length. The last drawing adds two bends and follows the two enclosures more closely.

## 2. What is eligible for editing

[Board geometry](../src/board.ts) translates local jack coordinates into millimetres on the board, including device rotation. Each connection has a stable ID. A route with `bends: null` is an unrouted guide. An empty list of bends represents a real, straight cable.

With no selection, the optimizer considers all eligible routes. A cable selection restricts the search to that cable. A device or schematic group selects incident cables of all families. The player can refine this list in **Advanced options**. The initial paths of all routed cables remain obstacles, including any outside the selection. When an edit succeeds, its new path becomes the obstacle for subsequent edits.

The following conditions protect the original work.

- Skip locked, unselected and unrouted cables. Skip paths awaiting review, devices with placement or clearance warnings, uncertain jack geometry and unsupported exit directions.
- Preserve cables that already cross, touch or overlap another routed cable, or touch themselves. The flat model cannot tell which cable was tied above another. The board and preview draw DC below signal for legibility. The project stores no cable height or overpass assignment.
- Reject any candidate that would introduce a new intersection, violate a clearance or exceed a fixed lead's length. Keep the original if every alternative fails.

### Finding a measurable loop

[Loop detection](../src/groups.ts) follows directed audio cables from one Send to its paired Return on the **same switcher**. A serial effect must have an unambiguous audio input and output. DC, MIDI and expression do not define the chain. Schematic wire labels and device positions have no effect on this walk.

A component can declare port ID pairs in `loopPairs`. For legacy components, matching Send and Return labels can produce a suggestion. Area scoring requires a declared pair or a confirmed suggestion whose controller, ports and member set still agree with the wiring. A group name alone carries no electrical meaning.

Detection can follow an explicitly linked junction box for grouping. The area calculation excludes such a loop because the internal cable route through the box is unknown. It also excludes incomplete, unreviewed, self-intersecting and degenerate projections. A candidate must keep an already measurable loop measurable, even with area scoring turned off.

## 3. Quantities used by the solver

### 3.1 Cable length and bends

Let $P_i=(p_0,\ldots,p_m)$ be the ordered centreline of cable $i$ between its physical jacks. Coordinates are in mm. Consecutive duplicate points and straight continuations are removed. With slack $s_i$ in mm, the reported length and bend count are

$$
\ell(P_i)=\sum_{j=1}^{m}\lVert p_j-p_{j-1}\rVert_2,\qquad
L_i=\ell(P_i)+s_i,\qquad
B_i=\max(0,m-1).
$$

This also works for diagonal hand-drawn segments. The software keeps $s_i$ constant, so a change in $L_i$ equals the change in geometric length. It never credits a saving for deleting slack. A fixed lead must still fit including slack.

The order of work depends on excess length over a direct connection,

$$
D_i=\ell(P_i)-\lVert p_m-p_0\rVert_2.
$$

The solver visits larger detours first and breaks equalities by cable ID. This avoids spending the first move on a long cable whose path is already straight.

### 3.2 Projected area

Concatenate the physical audio paths in signal order. Join adjacent jack positions across each effect by straight segments, then close the polygon from Return to Send. For vertices $q_j=(x_j,y_j)$ in mm, set $q_n=q_0$. The [shoelace formula](https://mathworld.wolfram.com/PolygonArea.html) gives

$$
A=\frac{1}{200}\left|\sum_{j=0}^{n-1}
(x_jy_{j+1}-x_{j+1}y_j)\right|\quad \text{cm}^2.
$$

The factor combines division by two with conversion from mm² to cm². A crossing can make signed areas cancel, so the implementation checks that the polygon is simple before using the absolute value. An unavailable measurement is omitted rather than recorded as zero.

The [Analog Devices tutorial on magnetic coupling](https://www.analog.com/media/en/training-seminars/tutorials/MT-095.pdf#page=6) explains why the area of an actual electrical loop can matter. PedalCAD knows the outline of a signal chain. It does not know the paths of shield currents, ground returns or internal conductors, the height of a cable, the shape of its slack or the local magnetic field. **This projection cannot predict hum, interference or a change in decibels.**

### 3.3 Close parallel audio and DC segments

Consider an audio segment $u$ and a DC segment $v$. For parallel segments, project both onto the unit direction of $u$. Let $I_u,I_v$ be the resulting intervals and let $d$ be the perpendicular distance between the supporting lines in mm. The weighted parallel length is

$$
e(u,v)=
\begin{cases}
\operatorname{length}(I_u\cap I_v)\max(0,1-d/20), & u\parallel v,\\
0, & \text{otherwise}.
\end{cases}
$$

For a proposed edit to $i$, sum $e$ over its segment pairs with all routed cables of the opposite family to get $E_i$. The measure is symmetric in the two segment directions. A 30 mm parallel overlap at a 5 mm gap contributes 22.5 mm. A perpendicular crossing contributes zero to this particular measure, but the separate crossing rule still applies. For MIDI and expression, $E_i=0$.

The 20 mm range is a software preference. [Sweetwater's pedalboard guide](https://www.sweetwater.com/insync/cable-management-pedalboards/) and [The Rig Dr's power guide](https://www.therigdr.com/blog/pedalboard-power-supply-guide) motivate reducing close parallel runs. Neither prescribes this distance or a universal top cable.

## 4. How a candidate wins

Every delta is the proposed value minus the **current** value for the cable or its loop. Let $a=1$ when area preference is on and a valid loop is available, and $a=0$ otherwise. Omit the area term entirely when there is no measurement. The implementation uses two comparisons, expressed in equivalent millimetres.

$$
\Delta C=\Delta L_i+8\,\Delta B_i+0.25\,a\,\Delta A,\qquad
\Delta J=\Delta C+\Delta E_i.
$$

| Parameter | Current value | Meaning |
| --- | ---: | --- |
| Bend weight | 8 mm per bend | A shorter path must justify its extra turns. |
| Area weight | 0.25 mm per cm² | A 32 cm² reduction offsets the cost of one bend. |
| Exposure weight | 1 | Each mm of weighted parallel length counts as one mm in the ranking. |

These values are design choices in [the optimizer](../src/optimize.ts). They are not fitted electrical constants. Length and bend count have precedent in [orthogonal connector routing](https://users.monash.edu/~mwybrow/papers/wybrow-gd-2009.pdf). PedalCAD searches a limited collection of alternatives and makes no global optimality claim.

1. By default require $\Delta L_i\leq 0$. The advanced length option can relax this test for an individual cable. The fixed lead limit always applies.
2. Require $\Delta E_i\leq 0$. This applies to the sum for the edited cable. It does not require every individual pair to improve.
3. With area preference on, reject an increase in measurable area. With it off, the preview still reports measurable areas.
4. Normally reject any increase in bends. When explicitly enabled, a positive bend change also requires strictly less area. The total of positive bend increments is limited to two per loop across both passes. Removing bends does not refill that allowance.
5. Require $\Delta C<0$ and choose the smallest $\Delta J$ among admissible alternatives. An improvement in exposure alone cannot trigger an edit. The original has score zero and wins ties. The first equal-scoring improving alternative stays selected. The numerical comparison tolerance is $10^{-6}$.

At unchanged length, two extra bends require **more than 64 cm²** of area reduction to pass the strict cost test. A saving of exactly 64 cm² would only tie. This explains why the advanced option sometimes makes no visible change.

## 5. Geometry and search procedure

[Route geometry](../src/routeGeometry.ts) prepares the fixed enclosure and plug rectangles once. A jack's rotated outward normal determines its first or last segment. A detachable plug reserves its modelled projection plus 2 mm of straight exit. A fixed lead reserves 8 mm. Unsupported face-up exits stay unchanged.

| Check | Rule for a proposed path |
| --- | --- |
| Board | Interior bends must lie at least 9 mm inside the outer edge, including the 6 mm rim. |
| Devices and plugs | Expand rectangular obstacles by 3 mm on each side. The first and last segments can reach their own jacks while staying out of the enclosure interior. Later segments cannot double back through the plug. |
| Other cables | At least 6 mm centreline separation from every other routed cable, including locked and unselected paths. |
| Self-clearance | No reversal or self-intersection. Nonadjacent segments must stay at least 3 mm apart. |
| Segments | At least 8 mm long after simplification. Bend coordinates must be representable at 0.1 mm resolution. |

The rectangle check clips the segment parameter against the horizontal and vertical bounds, as in [parametric line clipping](https://doi.org/10.1145/357332.357333). Cable clearance uses segment intersection and endpoint-to-segment distances, including diagonal segments. The minimum segment length does not model a circular bend radius.

### Candidate families

- Try a direct path, both orthogonal elbows between the exit points and paths with a shared horizontal or vertical segment. A route that already has diagonal sections can also try a diagonal link between the exits.
- Replace a subpath with a straight connection or one elbow. Slide an existing interior horizontal or vertical segment while keeping its neighbours connected.
- With the extra-bend option enabled, try replacing one right-angle corner with three. The resulting step can follow two enclosures of different depths.

Candidate coordinates come from the two exits, their midpoint, existing path points and the edges of expanded rectangles. To limit the search on each axis, rank coordinates $v$ by $|v-s|+|v-t|$, where $s,t$ are the exit coordinates on that axis. Keep the first 48, breaking ties by coordinate. A stepped corner uses at most 12 interior candidates per axis.

### Algorithm 1. Optimize existing routes

```text
Input   Project snapshot, selected cable IDs, length and area preferences
Output  Proposed bend edits, reasons for skipped routes, comparable loop areas

Build the board geometry and compact all routed paths
Protect ineligible paths and retain them as obstacles
Trace and measure all eligible loops
Prepare the exits and fixed obstacles of each editable route
Sort editable routes by decreasing detour, then by ID

For at most two passes
    Start with no accepted edits in this pass
    For each editable cable i in the fixed order
        Set best to its current path and bestScore to zero
        For each of the first 2,400 raw alternatives
            Simplify the alternative and skip duplicates
            Check length, bends, exit direction and physical clearance
            Compare against the latest paths of the other cables
            Recompute affected parallel exposure and loop area
            Skip candidates that violate any acceptance rule
            If deltaC is negative and deltaJ improves bestScore
                Remember this candidate, its score and area
        If best changed
            Replace the working path for i
            Update its loop area and debit any extra bends
    Stop early if this pass changed nothing

Rebuild the layout with the proposed edits and verify changed routes
Return only the edits and preview information
```

The initial eligibility check skips a cable outside 2–66 compact points. The area calculation skips a loop with more than 512 compact points across its initial cables. The 2,400 limit counts raw alternatives before deduplication **per cable per pass**. The second pass lets an earlier cable use space freed later. No simultaneous exchange of two paths is attempted.

For $k$ editable cables this bounds enumeration at $4{,}800k$ raw alternatives. Validation cost still depends on geometry. A candidate with $m$ segments can require $O(m^2 + m(R+S) + H^2)$ geometric checks for $R$ fixed rectangles, $S$ other routed segments and $H$ vertices in the affected polygon. This describes candidate checks only. It excludes setup, sorting and rendering.

A [Web Worker](../src/optimize.worker.ts) runs the search on a copy. The [preview dialog](../src/OptimizeDialog.tsx) shows individual changes, length and bend totals for **changed cables only**, and areas for full measurable loops. Applying the result replaces only the chosen bend lists in one history entry. Cancel discards the preview.

## 6. Reproduce the comparison

Open [Loop Routing](../examples/loop-routing.pedalcad), switch to Schematic and select the **Space** group. Return to Board and choose **Optimize routes**. The selection includes A04, A05, A06, D03 and D04. Only A04 and A06 change. Keep the length limit on. Use **Update preview** for each option change without applying the intermediate results.

| Setting | A04 Send | A05 Patch | A06 Return | Three cables | Bends | Area |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 261 mm | 80 mm | 414 mm | 755 mm | 6 | 416.63 cm² |
| Area scoring off | 235 mm | 80 mm | 396 mm | 711 mm | 6 | 426.13 cm² |
| Default | 235 mm | 80 mm | 396 mm | 711 mm | 6 | 318.56 cm² |
| Allow two more bends | 235 mm | 80 mm | 396 mm | 711 mm | 8 | 224.51 cm² |

Each cable includes 20 mm of slack. The dialog shows **675 → 631 mm** because it omits the unchanged 80 mm patch cable from its change summary. All three alternatives retain the twelve routed connections on the board. The loop's weighted parallel exposure to DC is zero throughout this example.

The default and stepped returns both run from $(69,152)$ to $(237,330)$ in board coordinates. The stepped path moves a 165 mm horizontal span up by 57 mm, enclosing $165\times57/100=94.05$ cm² less area. The added bends cost 16 mm. Comparing these two plans gives

$$
\Delta C=0+8(2)-0.25(94.05)=-7.5125.
$$

This comparison explains the preference between the two outcomes. The solver independently searches from the original each time the preview is updated. Different placements, locked cables or jack definitions can change which candidates survive.

From a checkout with the development dependencies already installed, run the [geometry and optimizer tests](../tests/optimize.test.ts) with

```sh
npm run test:ui -- tests/optimize.test.ts
```

The tests also exercise crossings, rotated connectors, fixed clearances, incomplete loops, diagonal detours, per-cable limits and undo. These are synthetic regression cases. They establish behaviour for the model and do not validate physical fit or measured noise on a real board.

## References

1. M. Wybrow, K. Marriott and P. J. Stuckey. [Orthogonal Connector Routing](https://users.monash.edu/~mwybrow/papers/wybrow-gd-2009.pdf). *Graph Drawing*, LNCS 5849, pp. 219–231, 2010. [Publication record](https://research.monash.edu/en/publications/orthogonal-connector-routing/).
2. Y.-D. Liang and B. A. Barsky. [A New Concept and Method for Line Clipping](https://doi.org/10.1145/357332.357333). *ACM Transactions on Graphics*, 3(1), pp. 1–22, 1984.
3. E. W. Weisstein. [Polygon Area](https://mathworld.wolfram.com/PolygonArea.html). *MathWorld*, Wolfram Research.
4. Analog Devices. [MT-095, EMI, RFI, and Shielding Concepts](https://www.analog.com/media/en/training-seminars/tutorials/MT-095.pdf#page=6), pp. 5–6. Magnetic coupling and circuit loop area.
5. Sweetwater. [Cable Management for Pedalboards](https://www.sweetwater.com/insync/cable-management-pedalboards/), 2022. Practical routing advice.
6. The Rig Dr. [Pedalboard Power Supply Guide](https://www.therigdr.com/blog/pedalboard-power-supply-guide), section on mounting and cable routing.
