import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_URL } from '@/config.js'
import UserMenu from "../Auth/UserMenu.jsx";
import {
    DndContext,
    closestCenter,
    PointerSensor,
    useSensor,
    useSensors
} from "@dnd-kit/core";
import {
    arrayMove,
    SortableContext,
    useSortable,
    verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export default function Category() {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [editingValue, setEditingValue] = useState("");
    const [addingNew, setAddingNew] = useState(false);
    const [error, setError] = useState("");
    const newCatRef = useRef(null);
    const inputRef = useRef(null);
    const navigate = useNavigate();

    const token = localStorage.getItem('token');
    const apiConfig = {
        headers: {
            Authorization: `Bearer ${token}`
        }
    };

    // Pobierz kategorie i checklisty, zlicz checklisty dla każdej kategorii
    const fetchCategories = async () => {
        setLoading(true);
        try {
            const [catRes, checkRes] = await Promise.all([
                axios.get(`${API_URL}/categories`, apiConfig),
                axios.get(`${API_URL}/checklists`, apiConfig)
            ]);
            const checklists = Array.isArray(checkRes.data) ? checkRes.data : [];
            const categories = Array.isArray(catRes.data) ? catRes.data : [];
            const checklistCountMap = {};
            checklists.forEach(ch => {
                checklistCountMap[ch.category_id] = (checklistCountMap[ch.category_id] || 0) + 1;
            });
            setCategories(categories.map(cat => ({
                ...cat,
                checklistCount: checklistCountMap[cat.id] || 0
            })));
        } catch (e) {
            setCategories([]);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    const handleAdd = () => {
        setAddingNew(true);
        setEditingId("new");
        setEditingValue("");
        setError("");
        setTimeout(() => {
            if (newCatRef.current) {
                newCatRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
            }
        }, 100);
    };

    const handleEdit = (cat) => {
        setEditingId(cat.id);
        setEditingValue(cat.name);
        setAddingNew(false);
        setError("");
    };

    const handleSave = async (valueFromInput) => {
        // Użyj wartości z inputa, jeśli została przekazana, w przeciwnym razie użyj editingValue
        const name = (valueFromInput || editingValue || inputRef.current?.value || "").trim();
        if (!name) {
            setError("Nazwa kategorii nie może być pusta.");
            return;
        }
        if (addingNew) {
            await axios.post(`${API_URL}/categories`, { name }, apiConfig);
        } else {
            await axios.patch(`${API_URL}/categories/${editingId}`, { name }, apiConfig);
        }
        setEditingId(null);
        setEditingValue("");
        setAddingNew(false);
        setError("");
        fetchCategories();
    };

    const handleCancel = () => {
        if (addingNew) {
            setAddingNew(false);
        }
        setEditingId(null);
        setEditingValue("");
        setError("");
    };

    const handleDelete = async (cat) => {
        if (window.confirm(`Czy na pewno chcesz usunąć kategorię "${cat.name}"?`)) {
            await axios.delete(`${API_URL}/categories/${cat.id}`, apiConfig);
            fetchCategories();
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
    );

    const handleDragEnd = async (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = categories.findIndex(cat => cat.id === active.id);
        const newIndex = categories.findIndex(cat => cat.id === over.id);

        const newCategories = arrayMove(categories, oldIndex, newIndex);
        setCategories(newCategories);

        try {
            await axios.patch(
                `${API_URL}/categories/${active.id}`,
                { ordering: newIndex + 1 },
                apiConfig
            );
        } catch (e) {
            fetchCategories();
        }
    };

    function SortableCategory({ cat, isDraggable, isEditing, editingValue, setEditingValue, onSave, onCancel, error, inputRef }) {
        const {
            attributes,
            listeners,
            setNodeRef,
            transform,
            transition,
            isDragging
        } = useSortable({ id: cat.id });

        const wasEditingRef = useRef(false);

        useEffect(() => {
            // Ustaw focus tylko gdy isEditing zmienia się z false na true
            if (isEditing && !wasEditingRef.current && inputRef.current) {
                inputRef.current.focus();
                // Opcjonalnie: ustaw kursor na końcu tekstu przy rozpoczęciu edycji
                const length = editingValue.length;
                inputRef.current.setSelectionRange(length, length);
            }
            wasEditingRef.current = isEditing;
        }, [isEditing, inputRef, editingValue]);

        const style = {
            transform: CSS.Transform.toString(transform),
            transition,
            opacity: isDragging ? 0.5 : 1,
            background: isDragging ? "#f8f9fa" : undefined,
            cursor: (!isEditing && cat.id !== "new") ? "pointer" : "default"
        };

        // Kliknięcie w <li> - nawigacja do /checklists/:id
        const handleLiClick = (e) => {
            if (isEditing || cat.id === "new") return;
            if (e.target.closest("button")) return;
            navigate(`/checklists/${cat.id}`);
        };

        // Obsługa klawiatury w trybie edycji
        const handleKeyDown = (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                // Synchronizuj wartość przed zapisem
                if (inputRef.current) {
                    const value = inputRef.current.value;
                    setEditingValue(value);
                    // Wywołaj onSave z wartością
                    setTimeout(() => {
                        onSave(value);
                    }, 0);
                } else {
                    onSave();
                }
            } else if (e.key === "Escape") {
                onCancel();
            }
        };

        return (
            <li
                ref={cat.id === "new" ? (el) => { setNodeRef(el); newCatRef.current = el; } : setNodeRef}
                style={style}
                className="list-group-item d-flex justify-content-between align-items-center"
                onClick={handleLiClick}
            >
                <span className="d-flex align-items-center w-100">
                    {isDraggable && !isEditing && (
                        <button
                            type="button"
                            className="btn btn-light btn-sm me-2 grip-btn"
                            style={{
                                background: "#f8f9fa",
                                border: "none",
                                color: "#b0b0b0",
                                padding: "4px 7px",
                                transition: "color 0.2s, background 0.2s"
                            }}
                            {...attributes}
                            {...listeners}
                            tabIndex={0}
                            title="Przeciągnij, by zmienić kolejność"
                        >
                            <i className="fas fa-grip-vertical"></i>
                        </button>
                    )}
                    {isEditing ? (
                        <div className="flex-grow-1" style={{ minWidth: 0 }}>
                            <input
                                key={`input-${cat.id}-${isEditing ? 'editing' : 'view'}`}
                                ref={inputRef}
                                type="text"
                                className={`form-control form-control-sm ${error ? "is-invalid" : ""}`}
                                defaultValue={editingValue}
                                onChange={() => {
                                    // Synchronizuj z state tylko dla walidacji błędów
                                    // Wartość jest zarządzana przez przeglądarkę (uncontrolled component)
                                    if (error) setError("");
                                }}
                                onBlur={() => {
                                    // Synchronizuj wartość przy utracie focusu
                                    if (inputRef.current) {
                                        setEditingValue(inputRef.current.value);
                                    }
                                }}
                                onKeyDown={handleKeyDown}
                                placeholder={cat.id === "new" ? "Nowa kategoria" : "Twoja kategoria"}
                                maxLength={255}
                                style={{ width: "100%" }}
                            />
                            {error && (
                                <div className="invalid-feedback" style={{ display: "block", fontSize: "0.85em" }}>
                                    {error}
                                </div>
                            )}
                        </div>
                    ) : (
                        <span className="flex-grow-1">
                            {cat.name}
                            <span className="category-count ms-1 small text-secondary opacity-50">({cat.checklistCount ?? 0})</span>
                        </span>
                    )}
                </span>
                <span className="d-flex align-items-start ms-2">
                    {isEditing ? (
                        <>
                            <button
                                className="btn btn-success btn-sm me-1"
                                title="Zatwierdź"
                                onClick={onSave}
                            >
                                <i className="fas fa-check"></i>
                            </button>
                            <button
                                className="btn btn-secondary btn-sm"
                                title="Anuluj"
                                onClick={onCancel}
                            >
                                <i className="fas fa-times"></i>
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                className="btn btn-sm link-primary me-2 px-1"
                                title="Edytuj"
                                onClick={e => { e.stopPropagation(); handleEdit(cat); }}
                            >
                                <i className="fas fa-pencil"></i>
                            </button>
                            <button
                                className="btn btn-sm link-danger px-1"
                                title="Usuń"
                                onClick={e => { e.stopPropagation(); handleDelete(cat); }}
                            >
                                <i className="fas fa-times"></i>
                            </button>
                        </>
                    )}
                </span>
            </li>
        );
    }

    const allCategories = addingNew
        ? [...categories, { id: "new", name: "", checklistCount: 0 }]
        : categories;

    return (
        <div className="container max-width-800 mt-5">
            <UserMenu />
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h1 className="h3 mb-0">Lista kategorii</h1>
                <button className="btn btn-primary" onClick={handleAdd} disabled={addingNew || editingId}>
                    <i className="fas fa-plus me-1"></i>Dodaj kategorię
                </button>
            </div>
            {loading ? (
                <div className="text-center py-5">
                    <div className="spinner-border" role="status"></div>
                </div>
            ) : allCategories.length === 0 ? (
                <div className="alert alert-info py-2 text-center">
                    Nie masz jeszcze żadnych kategorii. Dodaj kategorię, a następnie pasujące do niej zadania.
                </div>
            ) : (
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                >
                    <SortableContext
                        items={allCategories.map(cat => cat.id)}
                        strategy={verticalListSortingStrategy}
                    >
                        <ul className="list-group">
                            {allCategories.map(cat => (
                                <SortableCategory
                                    key={cat.id}
                                    cat={cat}
                                    isDraggable={allCategories.length > 1 && !editingId}
                                    isEditing={editingId === cat.id}
                                    editingValue={editingId === cat.id ? editingValue : ""}
                                    setEditingValue={setEditingValue}
                                    onSave={handleSave}
                                    onCancel={handleCancel}
                                    error={editingId === cat.id ? error : ""}
                                    inputRef={inputRef}
                                />
                            ))}
                        </ul>
                    </SortableContext>
                </DndContext>
            )}
        </div>
    );
}
