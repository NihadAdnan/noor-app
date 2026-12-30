/** "Large · Navy" in the chosen language */
export const variantIn = (tr: (text: string) => string, variant: string) => variant.split(" · ").map(tr).join(" · ");
