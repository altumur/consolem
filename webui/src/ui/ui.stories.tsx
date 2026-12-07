import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Button } from "./Button";
import { Confirm } from "./Confirm";
import { Menu } from "./Menu";
import { Sections } from "./Sections";
import { Suggest } from "./Suggest";

const meta: Meta = { title: "ui/Компоненты" };
export default meta;
type Story = StoryObj;

export const Buttons: Story = {
  name: "Кнопки",
  render: () => (
    <div className="hd-act">
      <Button>Обычная</Button>
      <Button primary>Главная</Button>
      <Button danger>Опасная</Button>
      <Button small>Малая</Button>
      <Button disabled>Недоступная</Button>
      <Button busy>Идёт запрос</Button>
    </div>
  ),
};
export const MenuStory: Story = {
  name: "Меню",
  render: () => (
    <Menu
      button={<Button>Ещё</Button>}
      items={[
        { id: "a", label: "Открыть", onPick: () => undefined },
        { id: "b", label: "Отмечен", checked: true, onPick: () => undefined },
        { id: "gap", gap: true },
        { id: "c", label: "Удалить", danger: true, onPick: () => undefined },
      ]}
    />
  ),
};
export const ConfirmStory: Story = {
  name: "Вопрос с вводом числа",
  render: () => (
    <Confirm
      title="Удалить объекты?"
      action="Удалить"
      danger
      count={3}
      onConfirm={() => undefined}
      onClose={() => undefined}
    >
      Консоль удалит 3 объекта
    </Confirm>
  ),
};
export const SuggestStory: Story = {
  name: "Поле с вариантами",
  render: function Render() {
    const [value, setValue] = useState("Axis");
    return (
      <Suggest
        id="s"
        className={undefined}
        value={value}
        options={["Axis", "Bosch", "Hikvision"]}
        onChange={setValue}
      />
    );
  },
};
export const SectionsStory: Story = {
  name: "Разделы",
  render: () => (
    <Sections
      page="story"
      items={["Первый", "Второй", "Третий"].map((title) => ({
        id: title,
        title,
        sum: "2 параметра",
        actions: <Button small>Изменить</Button>,
        body: "Содержимое раздела",
      }))}
    />
  ),
};
