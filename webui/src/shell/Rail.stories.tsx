import type { Meta, StoryObj } from "@storybook/react-vite";
import { Rail } from "./Rail";

const meta: Meta<typeof Rail> = { title: "shell/Рельс", component: Rail };
export default meta;

export const Default: StoryObj<typeof Rail> = { name: "Обычный" };
