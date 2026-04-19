const MapEditorSidebar = ({
  floors,
  buildings,
  selectedBuildingId,
  onSelectBuilding,
  selectedFloorId,
  onSelectFloor,
  selectedFloor,
  floorForm,
  setFloorForm,
  onCreateFloor,
  onUpdateSelectedFloor,
  onUploadFloorMap,
  pointForm,
  setPointForm,
  onCreatePoint
}) => {
  const getBuildingLabel = (building) => {
    if (!building?.name) return `Здание #${building?.id ?? ''}`
    if (building.id === 1) return `СП-4 (${building.name})`
    return building.name
  }

  return (
    <aside className="map-editor-sidebar">
      <section className="map-editor-section">
        <h3>Здание</h3>
        <select
          value={selectedBuildingId || ''}
          onChange={(e) => onSelectBuilding(Number.parseInt(e.target.value, 10) || null)}
        >
          <option value="">Выберите здание</option>
          {buildings.map((building) => (
            <option key={building.id} value={building.id}>
              {getBuildingLabel(building)}
            </option>
          ))}
        </select>
      </section>

      <section className="map-editor-section">
        <h3>Этажи</h3>
        <select value={selectedFloorId || ''} onChange={(e) => onSelectFloor(Number.parseInt(e.target.value, 10))}>
          <option value="">Выберите этаж</option>
          {floors.map((floor) => (
            <option key={floor.id} value={floor.id}>
              {floor.building_id === 1 ? `СП-4 (${floor.building_name})` : floor.building_name} — этаж {floor.floor_number}
            </option>
          ))}
        </select>
      </section>

      <section className="map-editor-section">
        <h3>Новый этаж</h3>
        <select
          value={floorForm.building_id}
          onChange={(e) => setFloorForm((prev) => ({ ...prev, building_id: e.target.value }))}
        >
          <option value="">Здание</option>
          {buildings.map((building) => (
            <option key={building.id} value={building.id}>
              {getBuildingLabel(building)}
            </option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Номер этажа"
          value={floorForm.floor_number}
          onChange={(e) => setFloorForm((prev) => ({ ...prev, floor_number: e.target.value }))}
        />
        <input
          type="text"
          placeholder="Название RU"
          value={floorForm.name_ru}
          onChange={(e) => setFloorForm((prev) => ({ ...prev, name_ru: e.target.value }))}
        />
        <input
          type="number"
          placeholder="Ширина карты"
          value={floorForm.width}
          onChange={(e) => setFloorForm((prev) => ({ ...prev, width: e.target.value }))}
        />
        <input
          type="number"
          placeholder="Высота карты"
          value={floorForm.height}
          onChange={(e) => setFloorForm((prev) => ({ ...prev, height: e.target.value }))}
        />
        <button type="button" className="action-button action-button--primary" onClick={onCreateFloor}>
          Добавить этаж
        </button>
      </section>

      <section className="map-editor-section">
        <h3>Редактировать выбранный этаж</h3>
        <input
          type="text"
          placeholder="Название RU"
          value={floorForm.name_ru}
          onChange={(e) => setFloorForm((prev) => ({ ...prev, name_ru: e.target.value }))}
        />
        <input
          type="number"
          placeholder="Ширина карты"
          value={floorForm.width}
          onChange={(e) => setFloorForm((prev) => ({ ...prev, width: e.target.value }))}
        />
        <input
          type="number"
          placeholder="Высота карты"
          value={floorForm.height}
          onChange={(e) => setFloorForm((prev) => ({ ...prev, height: e.target.value }))}
        />
        <button
          type="button"
          className="action-button action-button--secondary"
          onClick={onUpdateSelectedFloor}
          disabled={!selectedFloor}
        >
          Сохранить параметры этажа
        </button>
      </section>

      <section className="map-editor-section">
        <h3>Карта этажа</h3>
        <input type="file" accept=".png,.jpg,.jpeg,.webp" onChange={onUploadFloorMap} />
      </section>

      <section className="map-editor-section">
        <h3>Новая точка</h3>
        <input
          type="text"
          placeholder="Название RU"
          value={pointForm.name_ru}
          onChange={(e) => setPointForm((prev) => ({ ...prev, name_ru: e.target.value }))}
        />
        <input
          type="text"
          placeholder="Тип (room/stairs)"
          value={pointForm.type_code}
          onChange={(e) => setPointForm((prev) => ({ ...prev, type_code: e.target.value }))}
        />
        <input
          type="text"
          placeholder="Node ID (например n205)"
          value={pointForm.node_id}
          onChange={(e) => setPointForm((prev) => ({ ...prev, node_id: e.target.value }))}
        />
        <button type="button" className="action-button action-button--primary" onClick={onCreatePoint}>
          Добавить точку в центр
        </button>
      </section>
    </aside>
  )
}

export default MapEditorSidebar
