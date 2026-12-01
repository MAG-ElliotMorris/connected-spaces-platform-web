import { describe, it, expect, beforeAll } from 'vitest';
import { loadCSP } from '../../loadModule';
import type {
  IPolymorphismAbstractBaseTestType,
  PolymorphismDerivedValueTestType,
  PolymorphismMultipleInheritanceTestType,
  MainModule
} from 'connected-spaces-platform-bindings';

describe('Polymorphism', () => {
  let csp: MainModule;

  beforeAll(async () => {
    csp = await loadCSP();
  });

  // Basic tests

  it('Cannot instantiate abstract base class', () => {
    // @ts-expect-error Cannot instantiate abstract class
    expect(() => new csp.IPolymorphismAbstractBaseTestType()).toThrow();
  });

  it('Concrete types created directly have the correct type', () => {
    using base = csp.PolymorphismBaseTestType.create();
    using derived = csp.PolymorphismDerivedValueTestType.create(5);
    using multiple = csp.PolymorphismMultipleInheritanceTestType.create(5, 'name');

    expect(base.type).toBe(csp.PolymorphismTestType.Base);
    expect(derived.type).toBe(csp.PolymorphismTestType.DerivedValue);
    expect(multiple.type).toBe(csp.PolymorphismTestType.DerivedValueName);
  });

  it('Derived class can be passed as base class', () => {
    using derived = csp.PolymorphismDerivedValueTestType.create(5);

    const derivedAsBase: IPolymorphismAbstractBaseTestType = derived;

    expect(derivedAsBase.type).toBe(csp.PolymorphismTestType.DerivedValue);
  });

  // Inheritance tests

  it('Derived class has base and derived members', () => {
    using derived = csp.PolymorphismDerivedValueTestType.create(5);

    expect(derived.type).toBe(csp.PolymorphismTestType.DerivedValue);
    expect(derived.value).toBe(5);

    derived.value = 42;
    expect(derived.value).toBe(42);
  });

  it('Multiple inheritance class has members from all bases', () => {
    using multiple = csp.PolymorphismMultipleInheritanceTestType.create(5, 'name');

    expect(multiple.type).toBe(csp.PolymorphismTestType.DerivedValueName);
    expect(multiple.name).toBe('name');
    // The multiple inheritance type overrides the getter to add 10 to its value
    expect(multiple.value).toBe(15);

    multiple.name = 'renamed';
    expect(multiple.name).toBe('renamed');
  });

  it('Virtual overrides are called through the base class binding', () => {
    using multiple = csp.PolymorphismMultipleInheritanceTestType.create(5, 'name');

    // The multiple inheritance type overrides the getter to add 10 to its value
    expect(multiple.value).toBe(15);

    // Setting goes through the base setter, but the getter is still the override
    multiple.value = 20;
    expect(multiple.value).toBe(30);
  });

  // Returning polymorphic types from C++

  it.each([
    ['Base', 'Base'],
    ['DerivedValue', 'DerivedValue'],
    ['DerivedValueName', 'DerivedValueName']
  ] as const)('Created %s is returned as base class with correct type', (typeName, expectedName) => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    using created = helper.createPolymorphismTestType(csp.PolymorphismTestType[typeName]);

    expect(created).not.toBeNull();
    expect(created?.type).toBe(csp.PolymorphismTestType[expectedName]);
  });

  it('Created type can be downcast to concrete type', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    using created = helper.createPolymorphismTestType(csp.PolymorphismTestType.DerivedValueName);

    // We need to cast with | null because the creator function returns | null
    const multiple = created as PolymorphismMultipleInheritanceTestType | null;

    expect(multiple).not.toBeNull();
    expect(multiple?.type).toBe(csp.PolymorphismTestType.DerivedValueName);
    expect(multiple?.value).toBe(10); // 0 + 10 from override
    expect(multiple?.name).toBe('');

    multiple!.name = 'changed';
    expect(multiple?.name).toBe('changed');
  });

  it('Downcast to wrong concrete type has undefined derived members', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    using created = helper.createPolymorphismTestType(csp.PolymorphismTestType.Base);

    const wrong = created as PolymorphismDerivedValueTestType | null;

    // Base members still work
    expect(wrong?.type).toBe(csp.PolymorphismTestType.Base);

    // The runtime object is a Base, so derived members do not exist
    expect(wrong?.value).toBeUndefined();
  });

  // Passing polymorphic types into C++

  it.each(['Base', 'DerivedValue', 'DerivedValueName'] as const)('%s can be passed to C++ as base class by pointer, ref and const ref', (typeName) => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();
    using instance = helper.createPolymorphismTestType(csp.PolymorphismTestType[typeName]);

    expect(instance).not.toBeNull();

    const expected = csp.PolymorphismTestType[typeName];
    expect(helper.getTypeFromAbstractBaseByPointer(instance!)).toBe(expected);
    expect(helper.getTypeFromAbstractBaseByRef(instance!)).toBe(expected);
    expect(helper.getTypeFromAbstractBaseByConstRef(instance!)).toBe(expected);
  });

  it('Concrete types created in JS can be passed to C++ as base class', () => {
    using base = csp.PolymorphismBaseTestType.create();
    using derived = csp.PolymorphismDerivedValueTestType.create(5);
    using multiple = csp.PolymorphismMultipleInheritanceTestType.create(5, 'name');
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    expect(helper.getTypeFromAbstractBaseByConstRef(base)).toBe(csp.PolymorphismTestType.Base);
    expect(helper.getTypeFromAbstractBaseByConstRef(derived)).toBe(csp.PolymorphismTestType.DerivedValue);
    expect(helper.getTypeFromAbstractBaseByConstRef(multiple)).toBe(csp.PolymorphismTestType.DerivedValueName);
  });

  it('C++ sees virtual overrides and JS side state for types passed as base class', () => {
    using base = csp.PolymorphismBaseTestType.create();
    using derived = csp.PolymorphismDerivedValueTestType.create(5);
    using multiple = csp.PolymorphismMultipleInheritanceTestType.create(5, 'name');
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    // Not a value carrying type
    expect(helper.getValueFromAbstractBaseByConstRef(base)).toBe(-1);

    expect(helper.getValueFromAbstractBaseByConstRef(derived)).toBe(5);
    // State set from JS is visible to C++
    derived.value = 42;
    expect(helper.getValueFromAbstractBaseByConstRef(derived)).toBe(42);

    // The multiple inheritance override (+10) is dispatched through the vtable
    expect(helper.getValueFromAbstractBaseByConstRef(multiple)).toBe(15);
  });

  it('C++ owned objects can be passed back to C++ as base class', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    const ref = helper.getCppOwnedPolymorphismTestTypeAsAbstractBaseByRef();
    const pointer = helper.getCppOwnedPolymorphismTestTypeAsAbstractBaseAsPointer();

    expect(helper.getTypeFromAbstractBaseByRef(ref)).toBe(csp.PolymorphismTestType.DerivedValueName);
    expect(helper.getValueFromAbstractBaseByConstRef(ref)).toBe(110);

    expect(pointer).not.toBeNull();
    expect(helper.getTypeFromAbstractBaseByPointer(pointer!)).toBe(csp.PolymorphismTestType.DerivedValueName);
  });

  // C++ owned objects

  it('C++ owned object returned by pointer has correct runtime type', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    const pointer = helper.getCppOwnedPolymorphismTestTypeAsAbstractBaseAsPointer();

    expect(pointer).not.toBeNull();
    expect(pointer?.type).toBe(csp.PolymorphismTestType.DerivedValueName);

    const multiple = pointer as PolymorphismMultipleInheritanceTestType | null;
    expect(multiple?.value).toBe(110);
    expect(multiple?.name).toBe('CppOwned');
  });

  it('C++ owned object returned by pointer cannot be deleted', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    const pointer = helper.getCppOwnedPolymorphismTestTypeAsAbstractBaseAsPointer();

    expect(pointer).not.toBeNull();
    expect((pointer as any).delete).toBeUndefined();
    expect((pointer as any).deleteLater).toBeUndefined();
  });

  it('C++ owned object returned by reference cannot be deleted', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    const ref = helper.getCppOwnedPolymorphismTestTypeAsAbstractBaseByRef();

    expect((ref as any).delete).toBeUndefined();
    expect((ref as any).deleteLater).toBeUndefined();
  });

  it('C++ owned object returned by reference has correct runtime type', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    const ref = helper.getCppOwnedPolymorphismTestTypeAsAbstractBaseByRef();

    expect(ref.type).toBe(csp.PolymorphismTestType.DerivedValueName);

    const multiple = ref as PolymorphismMultipleInheritanceTestType;
    expect(multiple.value).toBe(110);
    expect(multiple.name).toBe('CppOwned');
  });
});
