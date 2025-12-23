import { useEffect, useState, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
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

const STATUS_UNDONE = 0;
const STATUS_DONE = 10;

export default function Task() {
    const { id: checklistId } = useParams();
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [editingValue, setEditingValue] = useState("");
    const [addingNew, setAddingNew] = useState(false);
    const [error, setError] = useState("");
    const [checklistName, setChecklistName] = useState("");
    const [editingChecklistName, setEditingChecklistName] = useState(false);
    const [editingChecklistValue, setEditingChecklistValue] = useState("");
    const [checklistError, setChecklistError] = useState("");
    const [categoryId, setCategoryId] = useState("");
    const [categoryName, setCategoryName] = useState("");
    const [creatingTemplate, setCreatingTemplate] = useState(false);
    const [templateSuccess, setTemplateSuccess] = useState(false);
    const [newTemplateId, setNewTemplateId] = useState(null);
    const newTaskRef = useRef(null);
    const inputRef = useRef(null);
    const checklistInputRef = useRef(null);
    const navigate = useNavigate();

    const token = localStorage.getItem('token');
    const apiConfig = {
        headers: {
            Authorization: `Bearer ${token}`
        }
    };

    // Pobierz nazwę checklisty i category_id
    const fetchChecklistName = async () => {
        try {
            const res = await axios.get(`${API_URL}/checklists/${checklistId}`, apiConfig);
            setChecklistName(res.data.name || "");
            setCategoryId(res.data.category_id || "");
        } catch {
            setChecklistName("");
            setCategoryId("");
        }
    };

    // Pobierz nazwę kategorii
    const fetchCategoryName = async () => {
        if (!categoryId) return;
        try {
            const res = await axios.get(`${API_URL}/categories/${categoryId}`, apiConfig);
            setCategoryName(res.data.name || "");
        } catch {
            setCategoryName("");
        }
    };

    // Pobierz zadania dla checklisty
    const fetchTasks = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/tasks?checklist_id=${checklistId}`, apiConfig);
            setTasks(Array.isArray(res.data) ? res.data : []);
        } catch {
            setTasks([]);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchChecklistName();
        fetchTasks();
    }, [checklistId]);

    useEffect(() => {
        fetchCategoryName();
    }, [categoryId]);

    // Ukryj komunikat sukcesu po 5 sekundach
    useEffect(() => {
        if (templateSuccess) {
            const timer = setTimeout(() => {
                setTemplateSuccess(false);
            }, 5000);
            return () => clearTimeout(timer);
        }
    }, [templateSuccess]);

    const handleAdd = () => {
        setAddingNew(true);
        setEditingId("new");
        setEditingValue("");
        setError("");
        setTimeout(() => {
            if (newTaskRef.current) {
                newTaskRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
            }
        }, 100);
    };

    const handleEdit = (item) => {
        setEditingId(item.id);
        setEditingValue(item.name);
        setAddingNew(false);
        setError("");
    };

    const handleSave = async (valueFromInput) => {
        // Użyj wartości z inputa, jeśli została przekazana, w przeciwnym razie użyj editingValue
        const name = (valueFromInput || editingValue || inputRef.current?.value || "").trim();
        if (!name) {
            setError("Nazwa zadania nie może być pusta.");
            return;
        }
        if (addingNew) {
            await axios.post(`${API_URL}/tasks`, { name, checklist_id: checklistId }, apiConfig);
        } else {
            await axios.patch(`${API_URL}/tasks/${editingId}`, { name }, apiConfig);
        }
        setEditingId(null);
        setEditingValue("");
        setAddingNew(false);
        setError("");
        fetchTasks();
    };

    const handleCancel = () => {
        if (addingNew) {
            setAddingNew(false);
        }
        setEditingId(null);
        setEditingValue("");
        setError("");
    };

    const handleDelete = async (item) => {
        if (window.confirm(`Czy na pewno chcesz usunąć zadanie "${item.name}"?`)) {
            await axios.delete(`${API_URL}/tasks/${item.id}`, apiConfig);
            fetchTasks();
        }
    };

    const handleStatusChange = async (item, checked) => {
        await axios.patch(`${API_URL}/tasks/${item.id}`, { status: checked ? STATUS_DONE : STATUS_UNDONE }, apiConfig);
        fetchTasks();
    };

    const handleEditChecklistName = () => {
        setEditingChecklistName(true);
        setEditingChecklistValue(checklistName);
        setChecklistError("");
        setTimeout(() => {
            if (checklistInputRef.current) {
                checklistInputRef.current.focus();
                const length = checklistName.length;
                checklistInputRef.current.setSelectionRange(length, length);
            }
        }, 0);
    };

    const handleSaveChecklistName = async () => {
        const name = (checklistInputRef.current?.value || editingChecklistValue || "").trim();
        if (!name) {
            setChecklistError("Nazwa checklisty nie może być pusta.");
            return;
        }
        try {
            await axios.patch(`${API_URL}/checklists/${checklistId}`, { name }, apiConfig);
            setChecklistName(name);
            setEditingChecklistName(false);
            setEditingChecklistValue("");
            setChecklistError("");
        } catch (e) {
            setChecklistError("Błąd podczas zapisywania nazwy checklisty.");
        }
    };

    const handleCancelChecklistName = () => {
        setEditingChecklistName(false);
        setEditingChecklistValue("");
        setChecklistError("");
    };

    const handleChecklistNameKeyDown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleSaveChecklistName();
        } else if (e.key === "Escape") {
            handleCancelChecklistName();
        }
    };

    // Nowa funkcja: tworzenie szablonu z checklisty
    const handleCreateTemplate = async () => {
        if (window.confirm(`Czy chcesz utworzyć szablon z checklisty "${checklistName}"?`)) {
            setCreatingTemplate(true);
            setTemplateSuccess(false);

            try {
                const response = await axios.post(
                    `${API_URL}/checklist-templates/clone-from-checklist/${checklistId}`,
                    {},
                    apiConfig
                );

                // Pobierz ID nowo utworzonego szablonu z odpowiedzi
                const checklistTemplateId = response.data.template?.id || response.data.id;

                if (checklistTemplateId) {
                    setNewTemplateId(checklistTemplateId);
                    setTemplateSuccess(true);

                    // Opcjonalnie: automatyczne przekierowanie po 3 sekundach
                    setTimeout(() => {
                        navigate(`/checklist-templates`);
                    }, 3000);
                }
            } catch (error) {
                console.error("Błąd tworzenia szablonu:", error);
                alert(`Nie udało się utworzyć szablonu: ${error.response?.data?.message || error.message}`);
            } finally {
                setCreatingTemplate(false);
            }
        }
    };

    // Przejdź do nowo utworzonego szablonu
    const navigateToNewTemplate = () => {
        if (newTemplateId) {
            navigate(`/checklist-templates`);
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
    );

    const handleDragEnd = async (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = tasks.findIndex(item => item.id === active.id);
        const newIndex = tasks.findIndex(item => item.id === over.id);

        const newTasks = arrayMove(tasks, oldIndex, newIndex);
        setTasks(newTasks);

        try {
            await axios.patch(
                `${API_URL}/tasks/${active.id}`,
                { ordering: newIndex + 1 },
                apiConfig
            );
        } catch {
            fetchTasks();
        }
    };

    function SortableTask({ item, isDraggable, isEditing, editingValue, setEditingValue, onSave, onCancel, error, inputRef }) {
        const {
            attributes,
            listeners,
            setNodeRef,
            transform,
            transition,
            isDragging
        } = useSortable({ id: item.id });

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

        const isDone = item.status === STATUS_DONE;
        const style = {
            transform: CSS.Transform.toString(transform),
            transition,
            opacity: isDragging ? 0.5 : 1,
            background: isDragging ? "#f8f9fa" : undefined
        };

        return (
            <li
                ref={item.id === "new" ? (el) => { setNodeRef(el); newTaskRef.current = el; } : setNodeRef}
                style={style}
                className={`list-group-item d-flex justify-content-between align-items-center${isDone ? " bg-success-subtle border-success" : ""}`}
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
                    {item.id !== "new" && !isEditing && (
                        <input
                            type="checkbox"
                            className="form-check-input mt-0 ms-1 me-2 lead"
                            checked={isDone}
                            onChange={e => handleStatusChange(item, e.target.checked)}
                            title={isDone ? "Zrobione" : "Nowe"}
                        />
                    )}
                    {isEditing ? (
                        <div className="flex-grow-1 ps-1" style={{ minWidth: 0 }}>
                            <input
                                key={`input-${item.id}-${isEditing ? 'editing' : 'view'}`}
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
                                onKeyDown={e => {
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
                                }}
                                placeholder={item.id === "new" ? "Nowe zadanie" : "Twoje zadanie"}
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
                            {item.name}
                        </span>
                    )}
                </span>
                <span className="d-flex align-items-center ms-2">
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
                                onClick={e => { e.stopPropagation(); handleEdit(item); }}
                            >
                                <i className="fas fa-pencil"></i>
                            </button>
                            <button
                                className="btn btn-sm link-danger px-1"
                                title="Usuń"
                                onClick={e => { e.stopPropagation(); handleDelete(item); }}
                            >
                                <i className="fas fa-times"></i>
                            </button>
                        </>
                    )}
                </span>
            </li>
        );
    }

    const allTasks = addingNew
        ? [...tasks, { id: "new", name: "" }]
        : tasks;

    const hasAllTasks = allTasks.length > 0;

    // Sprawdź, czy jakiekolwiek zadanie jest w trybie edycji
    const isAnyTaskEditing = editingId !== null;

    return (
        <div className="container max-width-800 mt-5">
            <div className="d-flex align-items-center justify-content-between mb-2">
                <nav aria-label="breadcrumb" className="me-3">
                    <ol className="breadcrumb mb-0 text-xs">
                        <li className="breadcrumb-item">
                            <Link to="/">Wszystkie kategorie</Link>
                        </li>
                        <li className="breadcrumb-item">
                            <Link to={`/checklists/${categoryId}`}>{categoryName}</Link>
                        </li>
                        <li className="breadcrumb-item active" aria-current="page">
                            {checklistName}
                        </li>
                    </ol>
                </nav>
                <UserMenu />
            </div>

            <div className="d-flex justify-content-between align-items-center mb-4">
                {editingChecklistName ? (
                    <div className="d-flex align-items-center gap-2 flex-grow-1 me-3">
                        <input
                            ref={checklistInputRef}
                            type="text"
                            className={`form-control ${checklistError ? "is-invalid" : ""}`}
                            defaultValue={editingChecklistValue}
                            onChange={() => {
                                if (checklistError) setChecklistError("");
                            }}
                            onBlur={() => {
                                if (checklistInputRef.current) {
                                    setEditingChecklistValue(checklistInputRef.current.value);
                                }
                            }}
                            onKeyDown={handleChecklistNameKeyDown}
                            placeholder="Nazwa checklisty"
                            maxLength={255}
                            style={{ fontSize: "1.5rem", fontWeight: "500" }}
                        />
                        <button
                            className="btn btn-success btn-sm"
                            title="Zatwierdź"
                            onClick={handleSaveChecklistName}
                        >
                            <i className="fas fa-check"></i>
                        </button>
                        <button
                            className="btn btn-secondary btn-sm"
                            title="Anuluj"
                            onClick={handleCancelChecklistName}
                        >
                            <i className="fas fa-times"></i>
                        </button>
                        {checklistError && (
                            <div className="invalid-feedback" style={{ display: "block", fontSize: "0.85em" }}>
                                {checklistError}
                            </div>
                        )}
                    </div>
                ) : (
                    <h1 className="h3 mb-0 d-flex align-items-center gap-2">
                        {checklistName}
                        <button
                            className="btn link-secondary ms-1 px-1 opacity-50"
                            title="Edytuj nazwę checklisty"
                            onClick={handleEditChecklistName}
                            disabled={addingNew || editingId}
                        >
                            <i className="fas fa-pencil"></i>
                        </button>
                    </h1>
                )}
                <button className="btn btn-primary" onClick={handleAdd} disabled={addingNew || editingId || editingChecklistName}>
                    <i className="fas fa-plus me-1"></i>Dodaj zadanie
                </button>
            </div>

            {/* Komunikat sukcesu */}
            {templateSuccess && (
                <div className="alert alert-success alert-dismissible fade show d-flex align-items-center" role="alert">
                    <i className="fas fa-check-circle me-2"></i>
                    <div>
                        <strong>Sukces!</strong> Szablon został utworzony pomyślnie.
                        {newTemplateId && (
                            <span>
                                {" "}
                                <button
                                    className="btn btn-link p-0 align-baseline text-success fw-bold"
                                    onClick={navigateToNewTemplate}
                                >
                                    Przejdź do szablonów
                                </button>
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        className="btn-close ms-auto"
                        onClick={() => setTemplateSuccess(false)}
                        aria-label="Close"
                    ></button>
                </div>
            )}

            {loading ? (
                <div className="text-center py-5">
                    <div className="spinner-border" role="status"></div>
                </div>
            ) : !hasAllTasks ? (
                <div className="alert alert-info py-2 text-center">
                    Nie ma jeszcze żadnego zadania w tej checkliście.
                </div>
            ) : (
                <>
                    <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={handleDragEnd}
                    >
                        <SortableContext
                            items={allTasks.map(item => item.id)}
                            strategy={verticalListSortingStrategy}
                        >
                            <ul className="list-group">
                                {allTasks.map(item => (
                                    <SortableTask
                                        key={item.id}
                                        item={item}
                                        isDraggable={allTasks.length > 1 && !editingId}
                                        isEditing={editingId === item.id}
                                        editingValue={editingId === item.id ? editingValue : ""}
                                        setEditingValue={setEditingValue}
                                        onSave={handleSave}
                                        onCancel={handleCancel}
                                        error={editingId === item.id ? error : ""}
                                        inputRef={inputRef}
                                    />
                                ))}
                            </ul>
                        </SortableContext>
                    </DndContext>

                    {/* Pokazuj przycisk "Utwórz szablon" tylko gdy NIE edytujemy żadnego zadania */}
                    {!isAnyTaskEditing && (
                        <div className="mt-4 text-end">
                            <button
                                className="btn btn-sm btn-outline-secondary px-3"
                                onClick={handleCreateTemplate}
                                disabled={creatingTemplate || loading}
                            >
                                {creatingTemplate ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                                        Tworzenie szablonu...
                                    </>
                                ) : (
                                    <>
                                        Utwórz szablon z tej checklisty
                                    </>
                                )}
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}