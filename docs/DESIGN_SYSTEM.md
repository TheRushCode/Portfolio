# Aurora Glass design system

The public site uses the Midnight Aurora and Frosted Pearl palettes from the brief. Dark surfaces are #080B14, #0D1220 and #111827 with violet/cyan accents. Light mode uses #F8FAFC and white surfaces with darker violet/cyan text. CSS custom properties drive both modes.

DM Sans provides interface typography and Space Mono provides small technical labels. Font loading uses display swap and system fallbacks. Original portraits and screenshots are preserved. Optimized WebP derivatives are generated through scripts/optimize-images.ts.

The design uses restrained gradients, glass surfaces, a bento introduction, project cards and a compact administration shell. Reusable local button variants follow the shadcn/ui utility pattern. Radix Dialog supplies modal semantics, focus management, Escape support and confirmation dialogs. The selected React Bits SpotlightCard source and license are retained in frontend/src/components/reactbits.

Motion handles the hero reveal. Reduced-motion preferences disable decorative motion and hover movement. React Bits ambient animation is disabled. Administrative screens use static surfaces.

Critical controls provide labels, visible focus, keyboard navigation, error/status feedback and minimum 44 px touch targets. Mobile navigation uses a focus-trapped Radix dialog. Semantic sections, headings and main landmarks support reading order. Certificate and experience sections hide when empty. Missing resume content has an explicit state.

Playwright checks 320, 375, 390, 768, 1024, 1440 and 1920 px widths. Automated accessibility checks cover the homepage, projects, contact and administrator login. These checks complement manual review.

The root repository license is preserved. The imported React Bits component has a separate MIT plus Commons Clause notice. Its component license remains beside the source.
