/*
 * Fake bindings just so we can build out a test suite.
 * These may get deleted at the end of the project. It's difficult to test
 * as you go without doing something like this, because much of CSP is
 * interdependent, so you can't really use many real types early on in the
 * bindings migration.
 *
 * This one is for testing polymorphic types.
 */

#include "../containers/Array.h"
#include "../containers/List.h"
#include "../containers/Map.h"
#include "../containers/Optional.h"
#include "../containers/String.h"
#include "../utils/Handles.h"
#include "BindingsTestType.h"

#include "CSP/Common/String.h"
#include "emscripten/bind.h"
#include "emscripten/val.h"
#include <string>
#include <utility>

enum class PolymorphismTestType { Base, DerivedValue, DerivedValueName };

// Interfaces

class IPolymorphismAbstractBaseTestType {
public:
    virtual ~IPolymorphismAbstractBaseTestType() = default;

    virtual PolymorphismTestType GetType() const = 0;
};

class IPolymorphismNameTestType {
public:
    virtual ~IPolymorphismNameTestType() = default;

    virtual const std::string& GetName() const = 0;
    virtual void SetName(std::string name) = 0;
};

// Implementations

/** Simple inheritance from abstract base */
class PolymorphismBaseTestType : public IPolymorphismAbstractBaseTestType {
public:
    ~PolymorphismBaseTestType() = default;
    PolymorphismBaseTestType() : m_type(PolymorphismTestType::Base) { }

    PolymorphismTestType GetType() const override { return m_type; }

protected:
    PolymorphismTestType m_type;
};

/** Simple inheritance from concrete base */
class PolymorphismDerivedValueTestType : public PolymorphismBaseTestType {
public:
    PolymorphismDerivedValueTestType() : PolymorphismDerivedValueTestType(0) { }
    PolymorphismDerivedValueTestType(int value) : m_value(value) { m_type = PolymorphismTestType::DerivedValue; }

    virtual int GetValue() const { return m_value; }
    virtual void SetValue(int value) { m_value = value; }

protected:
    int m_value {};
};

/** Multiple inheritance */
class PolymorphismMultipleInheritanceTestType : public PolymorphismDerivedValueTestType, public IPolymorphismNameTestType {
public:
    PolymorphismMultipleInheritanceTestType() : PolymorphismMultipleInheritanceTestType(0, "") { }
    PolymorphismMultipleInheritanceTestType(int value, std::string name) : PolymorphismDerivedValueTestType(value), m_name(std::move(name))
    {
        m_type = PolymorphismTestType::DerivedValueName;
    }

    int GetValue() const override { return m_value + 10; }

    const std::string& GetName() const override { return m_name; }
    void SetName(std::string name) override { m_name = std::move(name); }

private:
    std::string m_name;
};

// Helper class

class PolymorphismBindingMechanismsTestType {
public:
    PolymorphismBindingMechanismsTestType() { m_cppOwnedPolymorphismTestType = new PolymorphismMultipleInheritanceTestType(100, "CppOwned"); }

    IPolymorphismAbstractBaseTestType* CreatePolymorphismTestType(PolymorphismTestType type)
    {
        switch (type) {
        case PolymorphismTestType::Base:
            return new PolymorphismBaseTestType();
        case PolymorphismTestType::DerivedValue:
            return new PolymorphismDerivedValueTestType();
        case PolymorphismTestType::DerivedValueName:
            return new PolymorphismMultipleInheritanceTestType();
        }
    }

    IPolymorphismAbstractBaseTestType* GetCppOwnedPolymorphismTestTypeAsAbstractBaseAsPointer() const { return m_cppOwnedPolymorphismTestType; }
    IPolymorphismAbstractBaseTestType& GetCppOwnedPolymorphismTestTypeAsAbstractBaseByRef() const { return *m_cppOwnedPolymorphismTestType; }

    // Return the type enum of a polymorphic object passed in as a base class.
    // Each calls the virtual method from the C++ side, verifying that the upcast was performed correctly.
    PolymorphismTestType GetTypeFromAbstractBaseByPointer(const IPolymorphismAbstractBaseTestType* arg) const { return arg->GetType(); }
    PolymorphismTestType GetTypeFromAbstractBaseByRef(IPolymorphismAbstractBaseTestType& arg) const { return arg.GetType(); }
    PolymorphismTestType GetTypeFromAbstractBaseByConstRef(const IPolymorphismAbstractBaseTestType& arg) const { return arg.GetType(); }

    // Returns the value if the supplied argument can be cast to PolymorphismDerivedValueTestType, or -1 otherwise.
    int GetValueFromAbstractBaseByConstRef(const IPolymorphismAbstractBaseTestType& arg) const
    {
        const auto* valueType = dynamic_cast<const PolymorphismDerivedValueTestType*>(&arg);
        return valueType != nullptr ? valueType->GetValue() : -1;
    }

private:
    // Technically will leak, but this used for test code only
    PolymorphismMultipleInheritanceTestType* m_cppOwnedPolymorphismTestType;
};

// Bindings

EMSCRIPTEN_DECLARE_VAL_TYPE(IPolymorphismAbstractBaseTestTypePointer);
EMSCRIPTEN_DECLARE_VAL_TYPE(IPolymorphismAbstractBaseTestTypeReference);

EMSCRIPTEN_BINDINGS(CSPPolymorphismTestTypeBindings)
{
    emscripten::register_type<IPolymorphismAbstractBaseTestTypePointer>("IPolymorphismAbstractBaseTestType | null");
    emscripten::register_type<IPolymorphismAbstractBaseTestTypeReference>("IPolymorphismAbstractBaseTestType");

    emscripten::enum_<PolymorphismTestType>("PolymorphismTestType")
        .value("Base", PolymorphismTestType::Base)
        .value("DerivedValue", PolymorphismTestType::DerivedValue)
        .value("DerivedValueName", PolymorphismTestType::DerivedValueName);

    emscripten::class_<IPolymorphismAbstractBaseTestType>("IPolymorphismAbstractBaseTestType").property("type", &IPolymorphismAbstractBaseTestType::GetType);

    emscripten::class_<IPolymorphismNameTestType>("IPolymorphismNameTestType").property("name", &IPolymorphismNameTestType::GetName, &IPolymorphismNameTestType::SetName);

    emscripten::class_<PolymorphismBaseTestType, emscripten::base<IPolymorphismAbstractBaseTestType>>("PolymorphismBaseTestType")
        .class_function(
            "create()", +[]() { return PolymorphismBaseTestType(); });

    emscripten::class_<PolymorphismDerivedValueTestType, emscripten::base<PolymorphismBaseTestType>>("PolymorphismDerivedValueTestType")
        .class_function(
            "create(value)", +[](int value) { return PolymorphismDerivedValueTestType(value); })
        .property("value", &PolymorphismDerivedValueTestType::GetValue, &PolymorphismDerivedValueTestType::SetValue);

    emscripten::class_<PolymorphismMultipleInheritanceTestType, emscripten::base<PolymorphismDerivedValueTestType>>("PolymorphismMultipleInheritanceTestType")
        .class_function(
            "create(value, name)", +[](int value, std::string name) { return PolymorphismMultipleInheritanceTestType(value, std::move(name)); })
        .property("name", &PolymorphismMultipleInheritanceTestType::GetName, &PolymorphismMultipleInheritanceTestType::SetName);

    // Helper class bindings

    emscripten::class_<PolymorphismBindingMechanismsTestType>("PolymorphismBindingMechanismsTestType")
        .class_function(
            "create", +[]() { return PolymorphismBindingMechanismsTestType(); })
        .function("createPolymorphismTestType(type)", &PolymorphismBindingMechanismsTestType::CreatePolymorphismTestType, emscripten::return_value_policy::take_ownership(),
            emscripten::nonnull<emscripten::ret_val>())
        .function(
            "getCppOwnedPolymorphismTestTypeAsAbstractBaseAsPointer",
            +[](const PolymorphismBindingMechanismsTestType& self) {
                return bindings::utils::NonOwningVal<IPolymorphismAbstractBaseTestTypePointer>(self.GetCppOwnedPolymorphismTestTypeAsAbstractBaseAsPointer());
            })
        .function(
            "getCppOwnedPolymorphismTestTypeAsAbstractBaseByRef",
            +[](const PolymorphismBindingMechanismsTestType& self) {
                return bindings::utils::NonOwningVal<IPolymorphismAbstractBaseTestTypeReference>(&self.GetCppOwnedPolymorphismTestTypeAsAbstractBaseByRef());
            })
        .function("getTypeFromAbstractBaseByPointer", &PolymorphismBindingMechanismsTestType::GetTypeFromAbstractBaseByPointer, emscripten::allow_raw_pointers())
        .function("getTypeFromAbstractBaseByRef", &PolymorphismBindingMechanismsTestType::GetTypeFromAbstractBaseByRef)
        .function("getTypeFromAbstractBaseByConstRef", &PolymorphismBindingMechanismsTestType::GetTypeFromAbstractBaseByConstRef)
        .function("getValueFromAbstractBaseByConstRef", &PolymorphismBindingMechanismsTestType::GetValueFromAbstractBaseByConstRef);
}
